"use client";

import { usePathname, useRouter } from "next/navigation";
import { CalendarPlus2, Forward, Reply, ReplyAll } from "@mailflare/plugin-sdk/host/components/icons";
import { useLanguage } from "@mailflare/plugin-sdk/host/components/language-provider";
import { Button } from "@mailflare/plugin-sdk/host/design-system";
import { useVisibleApps } from "@mailflare/plugin-sdk/host/plugins/use-visible-apps";
import { parseAccountIndexFromPath } from "@mailflare/plugin-sdk/host/lib/auth/account-path";
import { buildCalendarEventFromEmailHref } from "@mailflare/plugin-sdk/host/lib/calendar/event-from-email";
import type { ReplyActionsInput } from "@mailflare/plugin-sdk/host/components/message-actions/types";
import { useReplyActions } from "./use-reply-actions";

/** Reply, reply all, forward, and 1-click Calendar event creation pinned under the reader. */
export function MessageReplyBar(props: ReplyActionsInput) {
	const { t } = useLanguage();
	const router = useRouter();
	const pathname = usePathname();
	const visibleApps = useVisibleApps();
	const calendarEnabled = visibleApps === null || visibleApps.some((app) => app.id === "app-calendar");
	const { handleReply, handleForward, canReplyAll, canForward, pending, error } = useReplyActions(props);
	const actions = [
		{ label: t("message.reply"), Icon: Reply, run: () => handleReply("reply"), show: true },
		{ label: t("message.replyAll"), Icon: ReplyAll, run: () => handleReply("replyAll"), show: canReplyAll },
		{ label: t("message.forward"), Icon: Forward, run: handleForward, show: canForward },
	];

	function handleCreateEvent() {
		const href = buildCalendarEventFromEmailHref({
			subject: props.subject,
			senderAddress: props.message?.fromAddr ?? props.senderAddress,
			snippet: props.bodyText ?? null,
			accountIndex: parseAccountIndexFromPath(pathname),
		});
		router.push(href);
	}

	return (
		<div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-line-subtle bg-surface px-4 py-3 sm:pl-[var(--reader-indent,30px)]">
			{actions.filter((action) => action.show).map(({ label, Icon, run }) => (
				<Button key={label} type="button" variant="outline" size="default" disabled={pending} onClick={() => void run()}>
					<Icon size={18} />
					{label}
				</Button>
			))}
			{calendarEnabled && (
				<Button type="button" variant="ghost" size="default" disabled={pending} onClick={handleCreateEvent}>
					<CalendarPlus2 size={18} />
					{t("message.createEvent")}
				</Button>
			)}
			{error && <span role="alert" className="text-xs text-danger">{error}</span>}
		</div>
	);
}
