import { NextResponse } from "next/server";
import { z } from "zod";
import { getEnv } from "@/lib/cloudflare";
import { requireUser } from "@/lib/auth/cookies";
import { canManageDomains } from "@/lib/auth/admin";
import { hasValidSessionMutationOrigin } from "@/lib/auth/origin";
import { getDomainForUser } from "@/lib/domains/service";
import { connectorQuery, mailConnector } from "@/lib/mail-connectors/registry";
import {
	assertSafeSmtpRelayHost,
	clearProviderCooldown,
	decryptFallbackPassword,
	readDomainFallbacks,
} from "@/lib/email/outbound-failover";

type Params = { params: Promise<{ id: string }> };

const testSchema = z.discriminatedUnion("kind", [
	z.object({
		kind: z.literal("provider"),
		id: z.string().max(64).optional(),
		provider: z.enum(["cloudflare", "resend", "ses", "smtp"]),
	}),
	z.object({
		kind: z.literal("smtp_custom"),
		id: z.string().max(64).optional(),
		hostname: z.string().min(1).max(253),
		port: z.coerce.number().int().min(1).max(65535),
		security: z.enum(["starttls", "tls", "none"]),
		username: z.string().max(256).optional(),
		password: z.string().max(512).optional(),
	}),
]);

export async function POST(request: Request, { params }: Params) {
	const { id } = await params;
	const env = getEnv();
	const user = await requireUser(env, request);
	if (!canManageDomains(user)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
	if (!hasValidSessionMutationOrigin(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });

	const domain = await getDomainForUser(env, user.id, id);
	if (!domain) return NextResponse.json({ error: "Not found" }, { status: 404 });

	const parsed = testSchema.safeParse(await request.json().catch(() => null));
	if (!parsed.success) return NextResponse.json({ error: "Invalid test payload" }, { status: 400 });
	const payload = parsed.data;

	try {
		if (payload.kind === "smtp_custom") {
			const hostname = assertSafeSmtpRelayHost(payload.hostname);
			let password = payload.password;
			if ((!password || password.length === 0) && payload.id) {
				const existing = (await readDomainFallbacks(env, domain.id)).find((item) => item.id === payload.id);
				if (existing && existing.kind === "smtp_custom" && existing.passwordEncrypted) {
					password = await decryptFallbackPassword(env, domain.id, existing.id, existing.passwordEncrypted);
				}
			}
			const result = await connectorQuery<{ ok: boolean; error?: string }>(
				env,
				"smtp",
				"checkCustom",
				{ ok: false, error: "SMTP connector is not installed" },
				{
					hostname,
					port: payload.port,
					security: payload.security,
					username: payload.username?.trim() || undefined,
					password,
					clientName: domain.hostname,
				},
			);
			if (result.ok && payload.id) clearProviderCooldown(`${domain.id}:${payload.id}`);
			return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
		}

		// Native provider check
		if (payload.provider === "smtp") {
			const result = await connectorQuery<{ ok: boolean; error?: string }>(
				env,
				"smtp",
				"check",
				{ ok: false, error: "SMTP connector is not installed" },
			);
			if (result.ok && payload.id) clearProviderCooldown(`${domain.id}:${payload.id}`);
			return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
		}

		const { connector, host } = mailConnector(env, payload.provider);
		await connector.configure(host);
		if (payload.id) clearProviderCooldown(`${domain.id}:${payload.id}`);
		return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
	} catch (err) {
		return NextResponse.json(
			{ ok: false, error: err instanceof Error ? err.message : "Connection test failed" },
			{ headers: { "Cache-Control": "no-store" } },
		);
	}
}
