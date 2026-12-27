import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getEnv } from "@/lib/cloudflare";
import { deleteSession, getSessionTokenFromRequestHeaders, getUserFromSession, SESSION_COOKIE } from "@/lib/auth/session";
import {
	ACCOUNTS_COOKIE,
	cookieOptions,
	getAccountTokenAtIndex,
	parseAccountTokens,
	resolveAccounts,
	serializeAccountTokens,
} from "@/lib/auth/accounts";
import { parseAccountIndexFromRequest } from "@/lib/auth/account-path";
import { recordAuthActivity } from "@/lib/auth/activity";
import { hasValidSessionMutationOrigin } from "@/lib/auth/origin";

export async function POST(request: Request) {
	if (!hasValidSessionMutationOrigin(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
	const env = getEnv();
	const jar = await cookies();
	const sessionCookieToken = jar.get(SESSION_COOKIE)?.value;
	const requestedIndex = parseAccountIndexFromRequest(request);
	const token = requestedIndex !== null
		? getAccountTokenAtIndex(jar.get(ACCOUNTS_COOKIE)?.value, sessionCookieToken, requestedIndex)
		: (getSessionTokenFromRequestHeaders(request) ?? sessionCookieToken);
	if (token) {
		const user = await getUserFromSession(env, token);
		if (user) await recordAuthActivity(env, { action: "auth.logout", userId: user.id, request });
		await deleteSession(env, token);
	}

	// Drop this account from the browser's set; promote another one if present.
	const remaining = await resolveAccounts(
		env,
		parseAccountTokens(jar.get(ACCOUNTS_COOKIE)?.value).filter((entry) => entry !== token),
	);
	const next = remaining[remaining.length - 1];
	const response = NextResponse.json({
		ok: true,
		...(next ? { token: next.token, accountIndex: remaining.length - 1, redirect: "/" } : {}),
	});
	response.headers.set("Cache-Control", "no-store");
	// Only overwrite the shared default session cookie if the signed-out account was using it.
	if (!sessionCookieToken || sessionCookieToken === token) {
		response.cookies.set(SESSION_COOKIE, next?.token ?? "", cookieOptions(next ? undefined : 0));
	}
	response.cookies.set(
		ACCOUNTS_COOKIE,
		serializeAccountTokens(remaining.map((account) => account.token)),
		cookieOptions(remaining.length ? undefined : 0),
	);
	return response;
}
