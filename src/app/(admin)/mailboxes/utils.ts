import { parseAccountIndexFromPath, stripAccountPrefix, withAccountPrefix } from "@/lib/auth/account-path";
import type { Mailbox } from "./types";

export function getMailboxAddress(mailbox: Pick<Mailbox, "localPart" | "hostname">): string {
	return `${mailbox.localPart}@${mailbox.hostname}`;
}

export function getMailboxName(mailbox: Pick<Mailbox, "displayName" | "localPart">): string {
	return mailbox.displayName?.trim() || mailbox.localPart;
}

export function getMailboxesBase(pathname: string) {
	const accountIndex = parseAccountIndexFromPath(pathname);
	const base = stripAccountPrefix(pathname).startsWith("/settings") ? "/settings/mailboxes" : "/mailboxes";
	return withAccountPrefix(base, accountIndex);
}
