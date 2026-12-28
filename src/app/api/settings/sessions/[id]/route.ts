import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { sessions } from "@/db/schema";
import { getEnv } from "@/lib/cloudflare";
import { requireSessionUser } from "@/lib/api/auth";
import { getCurrentSessionToken } from "@/lib/auth/cookies";
import { hashSessionToken } from "@/lib/auth/session";

export async function DELETE(
	request: Request,
	context: { params: Promise<{ id: string }> },
) {
	const env = getEnv();
	const auth = await requireSessionUser(env, request);
	if (auth.error) return auth.error;

	const { id } = await context.params;
	if (!id) return NextResponse.json({ error: "Session id required" }, { status: 400 });

	const db = getDb({ DB: env.DB_PRIMARY ?? env.DB });
	const [target] = await db
		.select({ id: sessions.id, tokenHash: sessions.tokenHash })
		.from(sessions)
		.where(and(eq(sessions.id, id), eq(sessions.userId, auth.user.id)))
		.limit(1);

	if (!target) {
		return NextResponse.json({ error: "Session not found" }, { status: 404 });
	}

	const currentToken = await getCurrentSessionToken(request);
	const currentHash = currentToken ? await hashSessionToken(currentToken) : null;
	if (currentHash && target.tokenHash === currentHash) {
		return NextResponse.json({ error: "Cannot revoke the current session here" }, { status: 400 });
	}

	await db.delete(sessions).where(and(eq(sessions.id, id), eq(sessions.userId, auth.user.id)));
	return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
