import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { domains } from "@/db/schema";
import { getEmailAddress } from "@/lib/email/address";
import { findMailConnector, mailConnector, MissingConnectorError } from "@/lib/mail-connectors/registry";
import type { OutboundProviderConfig, OutboundProviderMessage } from "@/lib/email/outbound-provider-types";
import {
	clearProviderCooldown,
	decryptFallbackPassword,
	formatProviderLabel,
	getFailoverLimits,
	getProviderCooldown,
	isFailoverEligibleError,
	markProviderCooldown,
	readDomainFallbacks,
	shouldCooldownProvider,
} from "@/lib/email/outbound-failover";
import type {
	ActiveSendingProvider,
	OutboundFailoverAttempt,
	OutboundFailoverResult,
	StoredFallbackEntry,
} from "@/lib/email/outbound-failover-types";

export type OutboundChainCandidate = {
	id: string;
	label: string;
	provider: ActiveSendingProvider;
	isPrimary: boolean;
	resolveConfig: () => Promise<unknown>;
};

export type OutboundProviderChain = {
	domainId: string;
	hostname: string;
	primaryProvider: ActiveSendingProvider;
	candidates: OutboundChainCandidate[];
};

/**
 * Each domain picks its own sender: a provider connector (Cloudflare Email Sending, Resend, Amazon SES, SMTP), or none
 * (receive-only).
 */
export async function getOutboundProviderConfig(env: CloudflareEnv, fromAddress: string): Promise<OutboundProviderConfig> {
	const hostname = getEmailAddress(fromAddress).split("@")[1]?.toLowerCase();
	const [domain] = hostname
		? await getDb(env).select({ provider: domains.sendingProvider }).from(domains).where(eq(domains.hostname, hostname)).limit(1)
		: [];
	if (!domain || domain.provider === "none") {
		throw new Error(`Sending is not set up for ${hostname ?? "this domain"}. Choose a sending provider on the Domains page.`);
	}
	const { connector, host } = mailConnector(env, domain.provider);
	return { provider: domain.provider, config: await connector.configure(host) };
}

function buildFallbackCandidate(
	env: CloudflareEnv,
	domainId: string,
	hostname: string,
	entry: StoredFallbackEntry,
): OutboundChainCandidate {
	if (entry.kind === "provider") {
		return {
			id: entry.id,
			label: entry.label || formatProviderLabel(entry.provider),
			provider: entry.provider,
			isPrimary: false,
			resolveConfig: async () => {
				const { connector, host } = mailConnector(env, entry.provider);
				return connector.configure(host);
			},
		};
	}

	return {
		id: entry.id,
		label: entry.label || entry.hostname,
		provider: "smtp",
		isPrimary: false,
		resolveConfig: async () => {
			const { host } = mailConnector(env, "smtp");
			const password = await decryptFallbackPassword(env, domainId, entry.id, entry.passwordEncrypted);
			return {
				hostname: entry.hostname,
				port: entry.port,
				security: entry.security,
				username: entry.username,
				password,
				clientName: hostname || "quetzalmail.local",
				connect: (options: { hostname: string; port: number; tls: "on" | "starttls" | "off" }) => host.connect(options),
			};
		},
	};
}

/**
 * Builds the ordered outbound failover chain for a domain:
 * #1 primary provider + up to N automatic backup providers (1 in Community, up to 4 in Pro/Team).
 */
export async function getOutboundProviderChain(env: CloudflareEnv, fromAddress: string): Promise<OutboundProviderChain> {
	const hostname = getEmailAddress(fromAddress).split("@")[1]?.toLowerCase();
	const [domain] = hostname
		? await getDb(env)
			.select({ id: domains.id, hostname: domains.hostname, provider: domains.sendingProvider })
			.from(domains)
			.where(eq(domains.hostname, hostname))
			.limit(1)
		: [];
	if (!domain || domain.provider === "none") {
		throw new Error(`Sending is not set up for ${hostname ?? "this domain"}. Choose a sending provider on the Domains page.`);
	}

	const primaryProvider = domain.provider;
	const candidates: OutboundChainCandidate[] = [
		{
			id: `primary:${primaryProvider}`,
			label: formatProviderLabel(primaryProvider),
			provider: primaryProvider,
			isPrimary: true,
			resolveConfig: async () => {
				const { connector, host } = mailConnector(env, primaryProvider);
				return connector.configure(host);
			},
		},
	];

	const [limits, storedFallbacks] = await Promise.all([
		getFailoverLimits(env),
		readDomainFallbacks(env, domain.id),
	]);

	const enabledFallbacks = storedFallbacks
		.filter((entry) => entry.enabled && (entry.kind === "smtp_custom" || entry.provider !== primaryProvider))
		.slice(0, limits.maxFallbacks);

	for (const entry of enabledFallbacks) {
		candidates.push(buildFallbackCandidate(env, domain.id, domain.hostname, entry));
	}

	return {
		domainId: domain.id,
		hostname: domain.hostname,
		primaryProvider,
		candidates,
	};
}

export async function sendThroughProvider(
	_env: CloudflareEnv,
	config: OutboundProviderConfig,
	message: OutboundProviderMessage,
	idempotencyKey?: string,
): Promise<{ messageId: string }> {
	const connector = findMailConnector(config.provider);
	if (!connector) throw new MissingConnectorError(config.provider);
	return connector.send(config.config, message, idempotencyKey);
}

/**
 * Sends a message through the domain's failover chain.
 * - Prefers healthy candidates (skips temporarily cooled-down providers unless all are in cooldown).
 * - Immediately fails over on quota (429), outage (5xx), timeout, or relay/auth errors.
 * - Stops immediately on recipient/message validation errors so backups are not spammed.
 */
export async function sendThroughProviderChain(
	_env: CloudflareEnv,
	chain: OutboundProviderChain,
	message: OutboundProviderMessage,
	idempotencyKey?: string,
): Promise<OutboundFailoverResult> {
	const healthy: OutboundChainCandidate[] = [];
	const cooledDown: OutboundChainCandidate[] = [];
	for (const candidate of chain.candidates) {
		const cdKey = `${chain.domainId}:${candidate.id}`;
		if (getProviderCooldown(cdKey)) cooledDown.push(candidate);
		else healthy.push(candidate);
	}
	const ordered = [...healthy, ...cooledDown];
	const attempts: OutboundFailoverAttempt[] = [];
	let lastError: unknown = null;

	for (let index = 0; index < ordered.length; index += 1) {
		const candidate = ordered[index];
		const cdKey = `${chain.domainId}:${candidate.id}`;
		try {
			const connector = findMailConnector(candidate.provider);
			if (!connector) throw new MissingConnectorError(candidate.provider);
			const config = await candidate.resolveConfig();
			const perAttemptKey = idempotencyKey
				? (candidate.isPrimary ? idempotencyKey : `${idempotencyKey}:${candidate.id}`)
				: undefined;
			const result = await connector.send(config, message, perAttemptKey);
			clearProviderCooldown(cdKey);
			attempts.push({ id: candidate.id, label: candidate.label, provider: candidate.provider });
			return {
				messageId: result.messageId,
				deliveredBy: candidate.label,
				deliveredProvider: candidate.provider,
				usedFallback: !candidate.isPrimary,
				attempts,
			};
		} catch (err) {
			lastError = err;
			const reason = err instanceof Error ? err.message : String(err ?? "Send failed");
			attempts.push({ id: candidate.id, label: candidate.label, provider: candidate.provider, error: reason });

			if (!isFailoverEligibleError(err)) {
				throw err;
			}
			if (shouldCooldownProvider(err)) {
				markProviderCooldown(cdKey, reason);
			}
		}
	}

	if (attempts.length > 1) {
		const summary = attempts.map((a) => `${a.label}: ${a.error ?? "failed"}`).join(" | ");
		throw new Error(`All ${attempts.length} sending providers failed (${summary})`);
	}
	throw lastError instanceof Error ? lastError : new Error("Send failed");
}
