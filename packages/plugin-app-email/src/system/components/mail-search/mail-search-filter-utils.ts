export type MailSearchReadFilter = "any" | "unread" | "read";

export type MailSearchFilters = {
	from: string;
	to: string;
	subject: string;
	includes: string;
	excludes: string;
	hasAttachment: boolean;
	starred: boolean;
	read: MailSearchReadFilter;
	after: string;
	before: string;
	/** Preserved operators not represented by dedicated form inputs (e.g. label:, category:). */
	extra: string;
};

export const EMPTY_MAIL_SEARCH_FILTERS: MailSearchFilters = {
	from: "",
	to: "",
	subject: "",
	includes: "",
	excludes: "",
	hasAttachment: false,
	starred: false,
	read: "any",
	after: "",
	before: "",
	extra: "",
};

const OPERATOR_RE = /(?:^|\s)(from|to|subject|title|has|is|after|before|newer|older|category|label):(?:"([^"]*)"|(\S+))/gi;

function normalizeDateInput(value: string): string {
	const match = value.trim().match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
	if (!match) return "";
	const year = Number(match[1]);
	const month = Number(match[2]);
	const day = Number(match[3]);
	const check = new Date(Date.UTC(year, month - 1, day));
	if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
		return "";
	}
	return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function formatOperatorValue(value: string): string {
	const cleaned = value.trim().replace(/"/g, "");
	if (!cleaned) return "";
	return /\s/.test(cleaned) ? `"${cleaned}"` : cleaned;
}

function formatTextToken(term: string, phrase: boolean): string {
	const cleaned = term.trim().replace(/"/g, "");
	if (!cleaned) return "";
	return phrase || /\s/.test(cleaned) ? `"${cleaned}"` : cleaned;
}

/**
 * Parse a QuetzalMail search string into structured Gmail-style filter fields.
 * Unknown/label/category operators are kept in `extra` so round-tripping never drops them.
 */
export function parseMailSearchFilters(raw: string): MailSearchFilters {
	const filters: MailSearchFilters = { ...EMPTY_MAIL_SEARCH_FILTERS };
	const extraParts: string[] = [];
	let rest = raw ?? "";

	rest = rest.replace(OPERATOR_RE, (match, key: string, quoted: string | undefined, bare: string | undefined) => {
		const value = (quoted ?? bare ?? "").trim();
		const lower = key.toLowerCase();
		switch (lower) {
			case "from":
				filters.from = value;
				return " ";
			case "to":
				filters.to = value;
				return " ";
			case "subject":
			case "title":
				filters.subject = value;
				return " ";
			case "has":
				if (/^attachments?$/i.test(value)) {
					filters.hasAttachment = true;
					return " ";
				}
				extraParts.push(match.trim());
				return " ";
			case "is":
				if (/^unread$/i.test(value)) {
					filters.read = "unread";
					return " ";
				}
				if (/^read$/i.test(value)) {
					filters.read = "read";
					return " ";
				}
				if (/^starred$/i.test(value)) {
					filters.starred = true;
					return " ";
				}
				extraParts.push(match.trim());
				return " ";
			case "after":
			case "newer": {
				const normalized = normalizeDateInput(value);
				if (normalized) filters.after = normalized;
				return " ";
			}
			case "before":
			case "older": {
				const normalized = normalizeDateInput(value);
				if (normalized) filters.before = normalized;
				return " ";
			}
			case "label":
			case "category":
				if (value) extraParts.push(`${lower}:${formatOperatorValue(value)}`);
				return " ";
			default:
				return match;
		}
	});

	if (/(^|\s):unread(?=\s|$)/i.test(rest)) {
		filters.read = "unread";
		rest = rest.replace(/(^|\s):unread(?=\s|$)/gi, " ");
	} else if (/(^|\s):read(?=\s|$)/i.test(rest)) {
		filters.read = "read";
		rest = rest.replace(/(^|\s):read(?=\s|$)/gi, " ");
	}

	const includeParts: string[] = [];
	const excludeParts: string[] = [];
	const tokenRe = /(-?)"([^"]+)"|(-?)(\S+)/g;
	let match: RegExpExecArray | null;
	while ((match = tokenRe.exec(rest))) {
		if (match[2] !== undefined) {
			const formatted = formatTextToken(match[2], true);
			if (!formatted) continue;
			if (match[1] === "-") excludeParts.push(formatted);
			else includeParts.push(formatted);
		} else {
			const negated = match[3] === "-";
			const cleaned = match[4].replace(/^-+/, "").trim();
			if (!cleaned) continue;
			if (negated) excludeParts.push(cleaned);
			else includeParts.push(cleaned);
		}
	}

	filters.includes = includeParts.join(" ");
	filters.excludes = excludeParts.join(" ");
	filters.extra = extraParts.join(" ");
	return filters;
}

/** Serialize structured filter fields back into QuetzalMail's native search syntax. */
export function buildMailSearchQuery(filters: MailSearchFilters): string {
	const parts: string[] = [];

	const from = formatOperatorValue(filters.from);
	if (from) parts.push(`from:${from}`);

	const to = formatOperatorValue(filters.to);
	if (to) parts.push(`to:${to}`);

	const subject = formatOperatorValue(filters.subject);
	if (subject) parts.push(`subject:${subject}`);

	const includes = filters.includes.trim().replace(/\s+/g, " ");
	if (includes) parts.push(includes);

	const excludeTokens: string[] = [];
	const tokenRe = /(-?)"([^"]+)"|(-?)(\S+)/g;
	let match: RegExpExecArray | null;
	while ((match = tokenRe.exec(filters.excludes))) {
		if (match[2] !== undefined) {
			const formatted = formatTextToken(match[2], true);
			if (formatted) excludeTokens.push(`-${formatted}`);
		} else {
			const cleaned = match[4].replace(/^-+/, "").trim();
			if (cleaned) excludeTokens.push(`-${cleaned}`);
		}
	}
	if (excludeTokens.length > 0) parts.push(excludeTokens.join(" "));

	if (filters.hasAttachment) parts.push("has:attachment");
	if (filters.read === "unread") parts.push("is:unread");
	else if (filters.read === "read") parts.push("is:read");
	if (filters.starred) parts.push("is:starred");

	const after = normalizeDateInput(filters.after);
	if (after) parts.push(`after:${after}`);

	const before = normalizeDateInput(filters.before);
	if (before) parts.push(`before:${before}`);

	const extra = filters.extra.trim().replace(/\s+/g, " ");
	if (extra) parts.push(extra);

	return parts.join(" ").trim();
}

/** Count structured search filters active in a query string (excludes plain free-text words). */
export function countActiveMailSearchFilters(raw: string): number {
	if (!raw.trim()) return 0;
	const parsed = parseMailSearchFilters(raw);
	let count = 0;
	if (parsed.from) count += 1;
	if (parsed.to) count += 1;
	if (parsed.subject) count += 1;
	if (parsed.excludes) count += 1;
	if (parsed.hasAttachment) count += 1;
	if (parsed.starred) count += 1;
	if (parsed.read !== "any") count += 1;
	if (parsed.after) count += 1;
	if (parsed.before) count += 1;
	if (parsed.extra) count += 1;
	return count;
}
