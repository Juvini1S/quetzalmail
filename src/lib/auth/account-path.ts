export const ACCOUNT_INDEX_HEADER = "x-quetzalmail-account-index";
export const ACCOUNT_INDEX_QUERY = "u";
export const TAB_ACCOUNT_INDEX_KEY = "quetzalmail:tab-account-index";
export const ACCOUNTS_COOKIE = "ep_accounts";
export const MAX_ACCOUNTS = 5;
export const MAX_ACCOUNT_INDEX = 9;

export function parseAccountTokens(value: string | undefined): string[] {
	if (!value) return [];
	return Array.from(new Set(value.split(".").filter(Boolean))).slice(0, MAX_ACCOUNTS);
}

export function serializeAccountTokens(tokens: string[]): string {
	return tokens.join(".");
}

/**
 * Ordered browser account list combining `ep_accounts` with a fallback `ep_session`
 * for sessions created before the multi-account cookie existed.
 */
export function getOrderedAccountTokens(
	accountsCookie: string | undefined,
	sessionCookie?: string | undefined,
): string[] {
	const tokens = parseAccountTokens(accountsCookie);
	if (sessionCookie && !tokens.includes(sessionCookie)) {
		tokens.push(sessionCookie);
	}
	return tokens.slice(0, MAX_ACCOUNTS);
}

export function getAccountTokenAtIndex(
	accountsCookie: string | undefined,
	sessionCookie: string | undefined,
	index: number,
): string | undefined {
	if (!Number.isInteger(index) || index < 0) return undefined;
	return getOrderedAccountTokens(accountsCookie, sessionCookie)[index];
}

const ACCOUNT_PATH_PATTERN = /^\/u\/([0-9])(\/.*)?$/;

const UNPREFIXED_PREFIXES = [
	"/api",
	"/_next",
	"/login",
	"/register",
	"/reset-password",
	"/setup",
	"/welcome",
	"/book",
	"/d",
	"/c",
	"/dav",
	"/jmap",
	"/mcp",
	"/.well-known",
	"/u",
	"/locales",
	"/app-icons",
];

const STATIC_FILE_PATTERN = /\.[a-z0-9]{1,8}$/i;

export function parseAccountIndex(value: string | number | null | undefined): number | null {
	if (typeof value === "number") {
		return Number.isInteger(value) && value >= 0 && value <= MAX_ACCOUNT_INDEX ? value : null;
	}
	if (typeof value !== "string") return null;
	const trimmed = value.trim();
	if (!/^[0-9]$/.test(trimmed)) return null;
	const parsed = Number(trimmed);
	return parsed >= 0 && parsed <= MAX_ACCOUNT_INDEX ? parsed : null;
}

export function parseAccountIndexFromPath(pathname: string | null | undefined): number | null {
	if (!pathname) return null;
	const match = pathname.match(ACCOUNT_PATH_PATTERN);
	return match ? parseAccountIndex(match[1]) : null;
}

export function stripAccountPrefix(pathname: string | null | undefined): string {
	if (!pathname) return "/";
	const match = pathname.match(ACCOUNT_PATH_PATTERN);
	if (!match) return pathname;
	return match[2] && match[2].length > 0 ? match[2] : "/";
}

function splitPathParts(path: string): { pathname: string; suffix: string } {
	const queryIndex = path.indexOf("?");
	const hashIndex = path.indexOf("#");
	let splitAt = -1;
	if (queryIndex !== -1 && hashIndex !== -1) splitAt = Math.min(queryIndex, hashIndex);
	else if (queryIndex !== -1) splitAt = queryIndex;
	else if (hashIndex !== -1) splitAt = hashIndex;
	if (splitAt === -1) return { pathname: path, suffix: "" };
	return { pathname: path.slice(0, splitAt), suffix: path.slice(splitAt) };
}

export function isAccountPrefixedAppPath(pathname: string): boolean {
	if (!pathname.startsWith("/") || pathname.startsWith("//")) return false;
	if (STATIC_FILE_PATTERN.test(pathname)) return false;
	for (const prefix of UNPREFIXED_PREFIXES) {
		if (pathname === prefix || pathname.startsWith(`${prefix}/`)) return false;
	}
	return true;
}

export function withAccountPrefix(path: string, accountIndex: number | null | undefined): string {
	const index = parseAccountIndex(accountIndex);
	if (index === null || !path.startsWith("/") || path.startsWith("//")) return path;
	const { pathname, suffix } = splitPathParts(path);
	if (!isAccountPrefixedAppPath(pathname)) return path;
	const prefixed = pathname === "/" ? `/u/${index}` : `/u/${index}${pathname}`;
	return `${prefixed}${suffix}`;
}

export function parseAccountIndexFromReferer(referer: string | null | undefined, requestOrigin?: string): number | null {
	if (!referer) return null;
	try {
		const url = new URL(referer);
		if (requestOrigin && url.origin !== requestOrigin) return null;
		return parseAccountIndexFromPath(url.pathname);
	} catch {
		return null;
	}
}

export function parseAccountIndexFromRequest(
	request?: Request,
	headerStore?: { get(name: string): string | null } | null,
): number | null {
	const fromHeader = parseAccountIndex(
		request?.headers.get(ACCOUNT_INDEX_HEADER) ?? headerStore?.get(ACCOUNT_INDEX_HEADER),
	);
	if (fromHeader !== null) return fromHeader;

	if (request?.url) {
		try {
			const url = new URL(request.url, "http://localhost");
			const fromQuery = parseAccountIndex(url.searchParams.get(ACCOUNT_INDEX_QUERY));
			if (fromQuery !== null) return fromQuery;
			const fromPath = parseAccountIndexFromPath(url.pathname);
			if (fromPath !== null) return fromPath;
			const origin = url.origin !== "http://localhost" ? url.origin : undefined;
			const fromReferer = parseAccountIndexFromReferer(request.headers.get("referer"), origin);
			if (fromReferer !== null) return fromReferer;
		} catch {
			// Ignore malformed URLs.
		}
	}

	const referer = headerStore?.get("referer");
	if (referer) {
		const host = headerStore?.get("host");
		const fromReferer = parseAccountIndexFromReferer(referer);
		if (fromReferer !== null) {
			if (!host) return fromReferer;
			try {
				if (new URL(referer).host === host) return fromReferer;
			} catch {
				// Ignore malformed referer.
			}
		}
	}

	return null;
}

export function getBrowserAccountIndex(): number | null {
	if (typeof window === "undefined") return null;
	const fromPath = parseAccountIndexFromPath(window.location?.pathname);
	if (fromPath !== null) return fromPath;
	try {
		return parseAccountIndex(window.sessionStorage?.getItem(TAB_ACCOUNT_INDEX_KEY));
	} catch {
		return null;
	}
}

export function setBrowserTabAccountIndex(index: number | null): void {
	if (typeof window === "undefined") return;
	try {
		const normalized = parseAccountIndex(index);
		if (normalized === null) window.sessionStorage?.removeItem(TAB_ACCOUNT_INDEX_KEY);
		else window.sessionStorage?.setItem(TAB_ACCOUNT_INDEX_KEY, String(normalized));
	} catch {
		// Ignore storage errors in private browsing.
	}
}

export const ACCOUNT_PREFS_SYNC_EVENT = "quetzalmail:account-prefs-sync";

export function getAccountScopedStorageKey(baseKey: string, accountIndex?: number | null): string {
	const resolved = accountIndex !== undefined ? parseAccountIndex(accountIndex) : getBrowserAccountIndex();
	return resolved !== null ? `${baseKey}:u:${resolved}` : baseKey;
}

/**
 * Storage key for UI preferences (theme, accent, density, reading layout, etc.).
 * Account slot 0 and unprefixed routes share `baseKey` so existing users keep their
 * saved settings, while additional accounts (`/u/1`, `/u/2`, ...) each get their own isolated key.
 */
export function getAccountPreferenceKey(baseKey: string, accountIndex?: number | null): string {
	const resolved = accountIndex !== undefined ? parseAccountIndex(accountIndex) : getBrowserAccountIndex();
	return resolved !== null && resolved > 0 ? `${baseKey}:u:${resolved}` : baseKey;
}

/** True when a `storage` event affects `baseKey` for the current tab's account slot. */
export function isMatchingAccountStorageEvent(event: Event, baseKey: string): boolean {
	if (typeof StorageEvent === "undefined" || !(event instanceof StorageEvent)) return true;
	return event.key === null || event.key === getAccountPreferenceKey(baseKey);
}
