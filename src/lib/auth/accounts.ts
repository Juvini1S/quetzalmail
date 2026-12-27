import { and, eq, gt, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { sessions, users } from "@/db/schema";
import { hashSessionToken, SESSION_COOKIE } from "@/lib/auth/session";
import {
	ACCOUNTS_COOKIE,
	getAccountTokenAtIndex,
	getOrderedAccountTokens,
	MAX_ACCOUNTS,
	parseAccountTokens,
	serializeAccountTokens,
} from "./account-path";

/**
 * Browser-wide set of signed-in accounts. Holds session tokens only; the
 * cookie is httpOnly so scripts cannot read it. A token placed here by a client
 * is useless unless it is already a live session in the database, so the
 * cookie needs no signature of its own.
 */
export {
	ACCOUNTS_COOKIE,
	getAccountTokenAtIndex,
	getOrderedAccountTokens,
	MAX_ACCOUNTS,
	parseAccountTokens,
	serializeAccountTokens,
};
const COOKIE_MAX_AGE = 60 * 60 * 24 * 30;

export function cookieOptions(maxAge = COOKIE_MAX_AGE) {
	return {
		httpOnly: true,
		secure: process.env.NODE_ENV === "production",
		sameSite: "lax" as const,
		path: "/",
		maxAge,
	};
}

export type AccountSummary = {
	userId: string;
	email: string;
	name: string;
	hasAvatar: boolean;
	avatarKey: string | null;
	token: string;
};

/** Resolve tokens to live, enabled users; dead tokens are dropped. */
export async function resolveAccounts(env: CloudflareEnv, tokens: string[]): Promise<AccountSummary[]> {
	if (tokens.length === 0) return [];
	const db = getDb(env);
	const hashes = await Promise.all(tokens.map((token) => hashSessionToken(token)));
	const rows = await db
		.select({ tokenHash: sessions.tokenHash, user: users })
		.from(sessions)
		.innerJoin(users, eq(users.id, sessions.userId))
		.where(and(inArray(sessions.tokenHash, hashes), gt(sessions.expiresAt, new Date())));
	const byHash = new Map(rows.map((row) => [row.tokenHash, row.user]));
	const accounts: AccountSummary[] = [];
	for (let i = 0; i < tokens.length; i++) {
		const user = byHash.get(hashes[i]);
		if (!user || user.disabled || user.deletedAt) continue;
		accounts.push({
			userId: user.id,
			email: user.email,
			name: user.name,
			hasAvatar: !!user.avatarKey,
			avatarKey: user.avatarKey,
			token: tokens[i],
		});
	}
	return accounts;
}

/** Add `token` to the set, replacing an older entry for the same user in-place so `/u/<index>` slots stay stable. */
export async function addAccountTokenWithIndex(
	env: CloudflareEnv,
	existing: string | undefined,
	token: string,
	previousActive?: string,
): Promise<{ serialized: string; index: number }> {
	// The session being replaced may predate the accounts cookie; keep it.
	const current = await resolveAccounts(env, parseAccountTokens(existing).concat(previousActive ?? []));
	const [added] = await resolveAccounts(env, [token]);
	const existingIndex = added ? current.findIndex((account) => account.userId === added.userId) : -1;
	let nextTokens: string[];
	let index: number;
	if (existingIndex !== -1) {
		nextTokens = current.map((account, i) => (i === existingIndex ? token : account.token));
		index = existingIndex;
	} else {
		nextTokens = [...current.map((account) => account.token), token].slice(-MAX_ACCOUNTS);
		index = nextTokens.length - 1;
	}
	return { serialized: serializeAccountTokens(nextTokens), index };
}

export async function addAccountToken(
	env: CloudflareEnv,
	existing: string | undefined,
	token: string,
	previousActive?: string,
): Promise<string> {
	return (await addAccountTokenWithIndex(env, existing, token, previousActive)).serialized;
}

/**
 * Record a fresh login in the accounts cookie. Switching accounts is a
 * convenience, so a failure here must never block the login itself.
 */
export async function rememberLogin(
	env: CloudflareEnv,
	response: { cookies: { set: (name: string, value: string, options: ReturnType<typeof cookieOptions>) => unknown } },
	existing: string | undefined,
	token: string,
	previousActive?: string,
): Promise<number | null> {
	try {
		const { serialized, index } = await addAccountTokenWithIndex(env, existing, token, previousActive);
		response.cookies.set(ACCOUNTS_COOKIE, serialized, cookieOptions());
		return index;
	} catch (error) {
		console.error("Could not record signed-in account", error);
		return null;
	}
}

export { SESSION_COOKIE };
