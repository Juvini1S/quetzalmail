import { NextResponse } from "next/server";
import { and, desc, eq, gt, ne } from "drizzle-orm";
import { getDb } from "@/db";
import { sessions } from "@/db/schema";
import { getEnv } from "@/lib/cloudflare";
import { requireSessionUser } from "@/lib/api/auth";
import { getCurrentSessionToken } from "@/lib/auth/cookies";
import { hashSessionToken } from "@/lib/auth/session";

export async function GET(request: Request) {
	const env = getEnv();
	const auth = await requireSessionUser(env, request);
	if (auth.error) return auth.error;

	const db = getDb({ DB: env.DB_PRIMARY ?? env.DB });
	const currentToken = await getCurrentSessionToken(request);
	const currentHash = currentToken ? await hashSessionToken(currentToken) : null;
	const now = new Date();
	const rows = await db
		.select({
			id: sessions.id,
			tokenHash: sessions.tokenHash,
			createdAt: sessions.createdAt,
			expiresAt: sessions.expiresAt,
		})
		.from(sessions)
		.where(and(eq(sessions.userId, auth.user.id), gt(sessions.expiresAt, now)))
		.orderBy(desc(sessions.createdAt));

	return NextResponse.json(
		{
			sessions: rows.map((row) => ({
				id: row.id,
				createdAt: row.createdAt.toISOString(),
				expiresAt: row.expiresAt.toISOString(),
				isCurrent: Boolean(currentHash && row.tokenHash === currentHash),
			})),
		},
		{ headers: { "Cache-Control": "no-store" } },
	);
}

/** Signs out all other browser sessions for this account while keeping the current session active. */
export async function DELETE(request: Request) {
	const env = getEnv();
	const auth = await requireSessionUser(env, request);
	if (auth.error) return auth.error;

	const currentToken = await getCurrentSessionToken(request);
	const currentHash = currentToken ? await hashSessionToken(currentToken) : null;
	if (!currentHash) {
		return NextResponse.json({ error: "Current session could not be identified" }, { status: 400 });
	}

	const db = getDb({ DB: env.DB_PRIMARY ?? env.DB });
	await db
		.delete(sessions)
		.where(and(eq(sessions.userId, auth.user.id), ne(sessions.tokenHash, currentHash)));

	return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
