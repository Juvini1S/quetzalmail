import { withAccountPrefix } from "@/lib/auth/account-path";
import { getEmailAddress } from "@/lib/email/address";

export type CalendarEventFromEmailInput = {
	subject?: string | null;
	senderAddress?: string | null;
	snippet?: string | null;
	accountIndex?: number | null;
};

export type CalendarEventDraftParams = {
	title: string;
	guests: string;
	description: string;
};

const SUBJECT_PREFIX_RE = /^(?:(?:re|fwd?|rv|aw|sv|tr)\s*:\s*)+/i;

export function cleanEmailSubjectForEvent(subject?: string | null): string {
	return (subject ?? "").trim().replace(SUBJECT_PREFIX_RE, "").trim();
}

/**
 * Builds an account-scoped `/calendar` URL that opens the New Event modal
 * pre-filled with the email's subject, sender, and summary.
 */
export function buildCalendarEventFromEmailHref({
	subject,
	senderAddress,
	snippet,
	accountIndex,
}: CalendarEventFromEmailInput): string {
	const params = new URLSearchParams();
	params.set("newEvent", "1");

	const cleanedTitle = cleanEmailSubjectForEvent(subject);
	if (cleanedTitle) params.set("title", cleanedTitle.slice(0, 140));

	const guestEmail = senderAddress ? getEmailAddress(senderAddress).trim() : "";
	if (guestEmail && guestEmail.includes("@")) params.set("guests", guestEmail);

	const summary = (snippet ?? "").replace(/\s+/g, " ").trim().slice(0, 360);
	if (summary) params.set("description", summary);

	const base = withAccountPrefix("/calendar", accountIndex);
	return `${base}?${params.toString()}`;
}

export function parseCalendarEventDraftFromParams(
	searchParams: Pick<URLSearchParams, "get">,
): CalendarEventDraftParams | null {
	if (searchParams.get("newEvent") !== "1") return null;
	return {
		title: (searchParams.get("title") ?? "").trim().slice(0, 140),
		guests: (searchParams.get("guests") ?? "").trim().slice(0, 320),
		description: (searchParams.get("description") ?? "").trim().slice(0, 500),
	};
}
