import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { pluginRecords } from "@/db/schema";
import { getLicenseStatus } from "@/lib/licenses/service";
import { openSecret, sealSecret } from "@/lib/plugins/secrets";
import { newId } from "@/lib/ids";
import type {
	ActiveSendingProvider,
	PublicFallbackEntry,
	SmtpRelayPresetId,
	SmtpRelaySecurity,
	StoredFallbackEntry,
	UpsertFallbackInput,
} from "./outbound-failover-types";

const PLUGIN_ID = "core:outbound-failover";
const COLLECTION = "domain-chain";

export const COMMUNITY_MAX_PROVIDERS = 2; // 1 primary + 1 automatic failover
export const COMMERCIAL_MAX_PROVIDERS = 5; // 1 primary + up to 4 automatic failovers

const COOLDOWN_MS = 10 * 60 * 1000;
const providerCooldowns = new Map<string, { until: number; reason: string }>();

export type SmtpRelayPreset = {
	id: SmtpRelayPresetId;
	name: string;
	hostname: string;
	port: number;
	security: SmtpRelaySecurity;
	spfInclude?: string;
	freeNoteKey: "smtp2go" | "bird" | "brevo" | "mailgun" | "postmark" | "custom";
};

export const SMTP_RELAY_PRESETS: SmtpRelayPreset[] = [
	{
		id: "smtp2go",
		name: "SMTP2GO",
		hostname: "mail.smtp2go.com",
		port: 587,
		security: "starttls",
		spfInclude: "include:spf.smtp2go.com",
		freeNoteKey: "smtp2go",
	},
	{
		id: "bird",
		name: "Bird (SparkPost)",
		hostname: "smtp.sparkpostmail.com",
		port: 587,
		security: "starttls",
		spfInclude: "include:sparkpostmail.com",
		freeNoteKey: "bird",
	},
	{
		id: "brevo",
		name: "Brevo",
		hostname: "smtp-relay.brevo.com",
		port: 587,
		security: "starttls",
		spfInclude: "include:spf.brevo.com",
		freeNoteKey: "brevo",
	},
	{
		id: "mailgun",
		name: "Mailgun",
		hostname: "smtp.mailgun.org",
		port: 587,
		security: "starttls",
		spfInclude: "include:mailgun.org",
		freeNoteKey: "mailgun",
	},
	{
		id: "postmark",
		name: "Postmark",
		hostname: "smtp.postmarkapp.com",
		port: 587,
		security: "starttls",
		spfInclude: "include:spf.mtasv.net",
		freeNoteKey: "postmark",
	},
	{
		id: "custom",
		name: "Custom SMTP",
		hostname: "",
		port: 587,
		security: "starttls",
		freeNoteKey: "custom",
	},
];

const BLOCKED_RELAY_HOSTS = new Set([
	"169.254.169.254",
	"metadata.google.internal",
	"metadata.goog",
]);

export function assertSafeSmtpRelayHost(hostname: string): string {
	const cleaned = hostname.trim().toLowerCase();
	if (!cleaned || cleaned.length > 253 || /[\s/\\@]/.test(cleaned)) {
		throw new Error("Invalid SMTP hostname");
	}
	if (BLOCKED_RELAY_HOSTS.has(cleaned)) {
		throw new Error("This SMTP hostname is not allowed");
	}
	return cleaned;
}

function recordKey(domainId: string): string {
	return `${PLUGIN_ID}/${COLLECTION}/${domainId}`;
}

function secretContext(domainId: string, entryId: string): string {
	return `${PLUGIN_ID}:${domainId}:${entryId}:password`;
}

export function hasFailoverEncryptionKey(env: CloudflareEnv): boolean {
	const key = env.PLUGIN_ENCRYPTION_KEY || env.MCP_ENCRYPTION_KEY;
	return Boolean(key && key.length >= 16);
}

export async function getFailoverLimits(env: CloudflareEnv): Promise<{
	plan: "community" | "pro" | "team";
	maxProviders: number;
	maxFallbacks: number;
}> {
	try {
		const status = await getLicenseStatus(env);
		const isPaid = status.active && (status.plan === "pro" || status.plan === "team");
		const maxProviders = isPaid ? COMMERCIAL_MAX_PROVIDERS : COMMUNITY_MAX_PROVIDERS;
		return {
			plan: isPaid ? status.plan : "community",
			maxProviders,
			maxFallbacks: maxProviders - 1,
		};
	} catch {
		return {
			plan: "community",
			maxProviders: COMMUNITY_MAX_PROVIDERS,
			maxFallbacks: COMMUNITY_MAX_PROVIDERS - 1,
		};
	}
}

export async function readDomainFallbacks(env: CloudflareEnv, domainId: string): Promise<StoredFallbackEntry[]> {
	try {
		const [row] = await getDb(env)
			.select({ data: pluginRecords.data })
			.from(pluginRecords)
			.where(eq(pluginRecords.id, recordKey(domainId)))
			.limit(1);
		if (!row) return [];
		const parsed = JSON.parse(row.data) as { fallbacks?: unknown };
		if (!Array.isArray(parsed.fallbacks)) return [];
		return parsed.fallbacks.filter((item): item is StoredFallbackEntry =>
			Boolean(item && typeof item === "object" && "id" in item && "kind" in item),
		);
	} catch {
		return [];
	}
}

export function toPublicFallback(entry: StoredFallbackEntry): PublicFallbackEntry {
	if (entry.kind === "provider") {
		return {
			id: entry.id,
			kind: "provider",
			provider: entry.provider,
			label: entry.label,
			enabled: entry.enabled,
		};
	}
	return {
		id: entry.id,
		kind: "smtp_custom",
		preset: entry.preset,
		label: entry.label,
		hostname: entry.hostname,
		port: entry.port,
		security: entry.security,
		username: entry.username,
		hasPassword: Boolean(entry.passwordEncrypted),
		enabled: entry.enabled,
	};
}

export async function saveDomainFallbacks(
	env: CloudflareEnv,
	domainId: string,
	inputs: UpsertFallbackInput[],
	primaryProvider: string,
): Promise<StoredFallbackEntry[]> {
	const limits = await getFailoverLimits(env);
	if (inputs.length > limits.maxFallbacks) {
		throw new Error(
			limits.plan === "community"
				? `Community Edition supports up to ${limits.maxProviders} sending providers (1 primary + ${limits.maxFallbacks} backup). Upgrade to Pro or Team for up to ${COMMERCIAL_MAX_PROVIDERS} providers.`
				: `A domain can have at most ${limits.maxProviders} sending providers (1 primary + ${limits.maxFallbacks} backups).`,
		);
	}

	const existing = await readDomainFallbacks(env, domainId);
	const existingById = new Map(existing.map((entry) => [entry.id, entry]));
	const seenNative = new Set<string>([primaryProvider]);
	const next: StoredFallbackEntry[] = [];

	for (const input of inputs) {
		const id = input.id?.trim() || newId("fb");
		if (input.kind === "provider") {
			if (seenNative.has(input.provider)) continue;
			seenNative.add(input.provider);
			next.push({
				id,
				kind: "provider",
				provider: input.provider,
				label: input.label?.trim() || undefined,
				enabled: input.enabled ?? true,
			});
			continue;
		}

		const hostname = assertSafeSmtpRelayHost(input.hostname);
		const port = Number(input.port);
		if (!Number.isInteger(port) || port < 1 || port > 65535) {
			throw new Error("SMTP port must be between 1 and 65535");
		}
		const prev = existingById.get(id);
		let passwordEncrypted: string | undefined =
			prev && prev.kind === "smtp_custom" ? prev.passwordEncrypted : undefined;
		if (input.clearPassword) {
			passwordEncrypted = undefined;
		} else if (typeof input.password === "string" && input.password.length > 0) {
			passwordEncrypted = await sealSecret(env, input.password, secretContext(domainId, id));
		}

		next.push({
			id,
			kind: "smtp_custom",
			preset: input.preset ?? "custom",
			label: input.label.trim().slice(0, 80) || hostname,
			hostname,
			port,
			security: input.security,
			username: input.username?.trim() || undefined,
			passwordEncrypted,
			enabled: input.enabled ?? true,
		});
	}

	const id = recordKey(domainId);
	const now = new Date();
	await getDb(env)
		.insert(pluginRecords)
		.values({
			id,
			pluginId: PLUGIN_ID,
			collection: COLLECTION,
			recordId: domainId,
			data: JSON.stringify({ fallbacks: next }),
			indexKey: domainId,
			sortValue: next.length,
			updatedAt: now,
		})
		.onConflictDoUpdate({
			target: pluginRecords.id,
			set: {
				data: JSON.stringify({ fallbacks: next }),
				sortValue: next.length,
				updatedAt: now,
			},
		});

	return next;
}

export async function decryptFallbackPassword(
	env: CloudflareEnv,
	domainId: string,
	entryId: string,
	encrypted?: string,
): Promise<string | undefined> {
	if (!encrypted) return undefined;
	return openSecret(env, encrypted, secretContext(domainId, entryId));
}

/**
 * Distinguishes provider/quota/network/auth failures (should fail over to next server)
 * from recipient or message validation failures (should NOT retry on backups).
 */
export function isFailoverEligibleError(err: unknown): boolean {
	const msg = (err instanceof Error ? err.message : String(err ?? "")).toLowerCase();
	if (!msg) return true;

	// Never fail over on bad recipient / message / suppression / policy errors
	const nonRetryablePatterns = [
		"suppressed",
		"suppression list",
		"invalid recipient",
		"user unknown",
		"mailbox unavailable",
		"mailbox not found",
		"no such user",
		"does not exist",
		"address rejected",
		"message too large",
		"exceeds maximum message size",
		"attachment",
		"missing from",
		"invalid from",
		"invalid email",
		"550 5.1.1",
		"550-5.1.1",
		"552 5.3.4",
	];
	if (nonRetryablePatterns.some((pattern) => msg.includes(pattern))) {
		return false;
	}

	return true;
}

export function shouldCooldownProvider(err: unknown): boolean {
	const msg = (err instanceof Error ? err.message : String(err ?? "")).toLowerCase();
	return (
		msg.includes("429") ||
		msg.includes("rate limit") ||
		msg.includes("quota") ||
		msg.includes("daily") ||
		msg.includes("monthly") ||
		msg.includes("limit exceeded") ||
		msg.includes("too many requests") ||
		msg.includes("did not answer in time") ||
		msg.includes("econnrefused") ||
		msg.includes("etimedout") ||
		msg.includes("502") ||
		msg.includes("503") ||
		msg.includes("504")
	);
}

export function getProviderCooldown(key: string): { until: number; reason: string } | null {
	const entry = providerCooldowns.get(key);
	if (!entry) return null;
	if (entry.until <= Date.now()) {
		providerCooldowns.delete(key);
		return null;
	}
	return entry;
}

export function markProviderCooldown(key: string, reason: string): void {
	providerCooldowns.set(key, { until: Date.now() + COOLDOWN_MS, reason: reason.slice(0, 200) });
}

export function clearProviderCooldown(key: string): void {
	providerCooldowns.delete(key);
}

export function listDomainCooldowns(domainId: string): Record<string, { until: number; reason: string }> {
	const prefix = `${domainId}:`;
	const out: Record<string, { until: number; reason: string }> = {};
	const now = Date.now();
	for (const [key, value] of providerCooldowns.entries()) {
		if (!key.startsWith(prefix)) continue;
		if (value.until <= now) {
			providerCooldowns.delete(key);
			continue;
		}
		out[key.slice(prefix.length)] = value;
	}
	return out;
}

export function formatProviderLabel(provider: ActiveSendingProvider): string {
	switch (provider) {
		case "cloudflare": return "Cloudflare Email";
		case "resend": return "Resend";
		case "ses": return "Amazon SES";
		case "smtp": return "SMTP";
	}
}
