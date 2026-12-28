import { NextResponse } from "next/server";
import { z } from "zod";
import { getEnv } from "@/lib/cloudflare";
import { requireUser } from "@/lib/auth/cookies";
import { canManageDomains } from "@/lib/auth/admin";
import { hasValidSessionMutationOrigin } from "@/lib/auth/origin";
import { getDomainForUser } from "@/lib/domains/service";
import {
	getFailoverLimits,
	hasFailoverEncryptionKey,
	listDomainCooldowns,
	readDomainFallbacks,
	saveDomainFallbacks,
	toPublicFallback,
} from "@/lib/email/outbound-failover";

type Params = { params: Promise<{ id: string }> };

const nativeEntrySchema = z.object({
	id: z.string().max(64).optional(),
	kind: z.literal("provider"),
	provider: z.enum(["cloudflare", "resend", "ses", "smtp"]),
	label: z.string().max(80).optional(),
	enabled: z.boolean().optional(),
});

const customSmtpEntrySchema = z.object({
	id: z.string().max(64).optional(),
	kind: z.literal("smtp_custom"),
	preset: z.enum(["smtp2go", "bird", "brevo", "mailgun", "postmark", "custom"]).optional(),
	label: z.string().min(1).max(80),
	hostname: z.string().min(1).max(253),
	port: z.coerce.number().int().min(1).max(65535),
	security: z.enum(["starttls", "tls", "none"]),
	username: z.string().max(256).optional(),
	password: z.string().max(512).optional(),
	clearPassword: z.boolean().optional(),
	enabled: z.boolean().optional(),
});

const putSchema = z.object({
	fallbacks: z.array(z.discriminatedUnion("kind", [nativeEntrySchema, customSmtpEntrySchema])).max(4),
});

export async function GET(request: Request, { params }: Params) {
	const { id } = await params;
	const env = getEnv();
	const user = await requireUser(env, request);
	const domain = await getDomainForUser(env, user.id, id);
	if (!domain) return NextResponse.json({ error: "Not found" }, { status: 404 });

	const [limits, stored] = await Promise.all([
		getFailoverLimits(env),
		readDomainFallbacks(env, domain.id),
	]);

	return NextResponse.json(
		{
			primary: domain.sendingProvider,
			fallbacks: stored.map(toPublicFallback),
			plan: limits.plan,
			maxProviders: limits.maxProviders,
			maxFallbacks: limits.maxFallbacks,
			encryptionActive: hasFailoverEncryptionKey(env),
			cooldowns: listDomainCooldowns(domain.id),
		},
		{ headers: { "Cache-Control": "no-store" } },
	);
}

export async function PUT(request: Request, { params }: Params) {
	const { id } = await params;
	const env = getEnv();
	const user = await requireUser(env, request);
	if (!canManageDomains(user)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
	if (!hasValidSessionMutationOrigin(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });

	const domain = await getDomainForUser(env, user.id, id);
	if (!domain) return NextResponse.json({ error: "Not found" }, { status: 404 });

	const parsed = putSchema.safeParse(await request.json().catch(() => null));
	if (!parsed.success) {
		return NextResponse.json({ error: "Invalid failover configuration" }, { status: 400 });
	}

	try {
		const saved = await saveDomainFallbacks(env, domain.id, parsed.data.fallbacks, domain.sendingProvider);
		const limits = await getFailoverLimits(env);
		return NextResponse.json(
			{
				primary: domain.sendingProvider,
				fallbacks: saved.map(toPublicFallback),
				plan: limits.plan,
				maxProviders: limits.maxProviders,
				maxFallbacks: limits.maxFallbacks,
				cooldowns: listDomainCooldowns(domain.id),
			},
			{ headers: { "Cache-Control": "no-store" } },
		);
	} catch (err) {
		return NextResponse.json(
			{ error: err instanceof Error ? err.message : "Could not save failover providers" },
			{ status: 400 },
		);
	}
}
