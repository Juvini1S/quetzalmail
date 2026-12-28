import { getAccountPreferenceKey } from "@/lib/auth/account-path";

export const STRIP_TRACKING_STORAGE_KEY = "quetzalmail-strip-link-tracking";
export const LINK_TRACKING_CHANGED_EVENT = "quetzalmail:link-tracking-changed";

export type LinkRiskReason =
	| "unsafe_protocol"
	| "embedded_credentials"
	| "punycode"
	| "ip_host"
	| "domain_mismatch";

export type LinkSafetyResult =
	| { safe: true; href: string; actualHost: string }
	| {
		safe: false;
		reason: LinkRiskReason;
		href: string;
		actualHost: string;
		claimedHost?: string;
	};

const TRACKING_PARAM_EXACT = new Set([
	"fbclid",
	"gclid",
	"gbraid",
	"wbraid",
	"dclid",
	"msclkid",
	"mc_eid",
	"mc_cid",
	"mkt_tok",
	"_hsenc",
	"_hsmi",
	"hsctatracking",
	"vero_id",
	"yclid",
	"igshid",
	"si",
	"oly_enc_id",
	"oly_anon_id",
	"rb_clickid",
	"wickedid",
	"s_cid",
	"ref_src",
	"ref_url",
]);

const IPV4_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/;
const VISIBLE_URL_RE = /(?:https?:\/\/)?(?:www\.)?([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+)(?::\d+)?(?:[/?#][^\s]*)?/i;

const MULTI_PART_TLDS = new Set([
	"co.uk",
	"org.uk",
	"ac.uk",
	"com.au",
	"net.au",
	"com.br",
	"com.mx",
	"com.gt",
	"com.ar",
	"com.co",
	"com.es",
	"co.jp",
	"co.nz",
	"co.za",
	"com.tr",
	"com.cn",
]);

function normalizeHost(host: string): string {
	return host.trim().toLowerCase().replace(/\.+$/, "").replace(/^www\./, "");
}

function getBaseDomain(host: string): string {
	const clean = normalizeHost(host);
	const parts = clean.split(".").filter(Boolean);
	if (parts.length <= 2) return clean;
	const lastTwo = parts.slice(-2).join(".");
	if (MULTI_PART_TLDS.has(lastTwo) && parts.length >= 3) {
		return parts.slice(-3).join(".");
	}
	return lastTwo;
}

function extractClaimedHost(visibleText: string): string | null {
	const trimmed = visibleText.trim();
	if (!trimmed || trimmed.length > 240) return null;
	// Ignore email addresses like support@quetzalmail.com
	if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return null;
	// Only check visible text that looks directly like a URL or bare domain (not prose with a dot like "v1.5").
	const match = trimmed.match(VISIBLE_URL_RE);
	if (!match) return null;
	const fullMatch = match[0];
	const before = trimmed.slice(0, match.index ?? 0);
	if (before.endsWith("@")) return null;
	// If there is substantial unrelated prose around it (more than 12 chars), require an explicit http(s):// or www. prefix.
	const nonMatchedLength = trimmed.length - fullMatch.length;
	if (nonMatchedLength > 12 && !/^(?:https?:\/\/|www\.)/i.test(fullMatch)) return null;
	const candidate = normalizeHost(match[1]);
	const tld = candidate.split(".").pop() ?? "";
	if (!/^[a-z]{2,24}$/.test(tld)) return null;
	// Avoid false positives on filenames like invoice.pdf or report.docx
	if (["pdf", "doc", "docx", "xls", "xlsx", "csv", "png", "jpg", "jpeg", "gif", "webp", "zip", "txt", "html", "htm", "ics"].includes(tld)) {
		return null;
	}
	return candidate;
}

/**
 * Inspects a clicked email link for common phishing indicators:
 * - Unsafe protocols (javascript:, data:, vbscript:)
 * - Embedded URL credentials (https://trusted.com@evil.xyz)
 * - Punycode / IDN homograph labels (xn--...)
 * - Raw IP-address destinations disguised behind non-IP link text
 * - Deceptive link text naming a different domain than the real href
 */
export function analyzeEmailLink(rawHref: string, visibleText = ""): LinkSafetyResult {
	const href = rawHref.trim();
	if (/^(?:javascript|data|vbscript):/i.test(href)) {
		return { safe: false, reason: "unsafe_protocol", href, actualHost: "" };
	}

	let parsed: URL;
	try {
		parsed = new URL(href);
	} catch {
		return { safe: true, href, actualHost: "" };
	}

	if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
		return { safe: true, href, actualHost: parsed.hostname };
	}

	const actualHost = normalizeHost(parsed.hostname);

	if (parsed.username || parsed.password) {
		return { safe: false, reason: "embedded_credentials", href, actualHost };
	}

	if (actualHost.split(".").some((label) => label.startsWith("xn--"))) {
		return { safe: false, reason: "punycode", href, actualHost };
	}

	const isIpHost = IPV4_RE.test(actualHost) || actualHost.startsWith("[") || actualHost.includes(":");
	if (isIpHost && !visibleText.includes(actualHost)) {
		return { safe: false, reason: "ip_host", href, actualHost };
	}

	const claimedHost = extractClaimedHost(visibleText);
	if (claimedHost && getBaseDomain(claimedHost) !== getBaseDomain(actualHost)) {
		return {
			safe: false,
			reason: "domain_mismatch",
			href,
			actualHost,
			claimedHost,
		};
	}

	return { safe: true, href, actualHost };
}

/**
 * Removes common marketing / click-tracking query parameters (utm_*, fbclid, gclid, etc.)
 * while leaving functional parameters (tokens, IDs, routes) untouched.
 */
export function stripLinkTrackingParams(rawHref: string): {
	cleanedUrl: string;
	strippedCount: number;
	strippedParams: string[];
} {
	let parsed: URL;
	try {
		parsed = new URL(rawHref);
	} catch {
		return { cleanedUrl: rawHref, strippedCount: 0, strippedParams: [] };
	}
	if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
		return { cleanedUrl: rawHref, strippedCount: 0, strippedParams: [] };
	}

	const strippedParams: string[] = [];
	const keys = Array.from(new Set(Array.from(parsed.searchParams.keys())));
	for (const key of keys) {
		const lower = key.toLowerCase();
		if (lower.startsWith("utm_") || TRACKING_PARAM_EXACT.has(lower)) {
			parsed.searchParams.delete(key);
			strippedParams.push(key);
		}
	}

	if (strippedParams.length === 0) {
		return { cleanedUrl: rawHref, strippedCount: 0, strippedParams: [] };
	}
	return {
		cleanedUrl: parsed.toString(),
		strippedCount: strippedParams.length,
		strippedParams,
	};
}

export function isLinkTrackingStripEnabled(): boolean {
	if (typeof window === "undefined") return true;
	try {
		return window.localStorage.getItem(getAccountPreferenceKey(STRIP_TRACKING_STORAGE_KEY)) !== "false";
	} catch {
		return true;
	}
}

export function setLinkTrackingStripEnabled(enabled: boolean): void {
	if (typeof window === "undefined") return;
	try {
		const key = getAccountPreferenceKey(STRIP_TRACKING_STORAGE_KEY);
		if (enabled) window.localStorage.removeItem(key);
		else window.localStorage.setItem(key, "false");
	} catch {
		// Private browsing or blocked storage.
	}
	window.dispatchEvent(new CustomEvent(LINK_TRACKING_CHANGED_EVENT, { detail: enabled }));
}
