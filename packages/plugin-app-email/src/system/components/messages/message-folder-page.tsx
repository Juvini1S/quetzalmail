"use client";

import Link from "next/link";
import { confirmDialog, confirmDestructive, alertDialog } from "@mailflare/plugin-sdk/host/components/ui/confirm-dialog";
import { usePathname, useRouter } from "next/navigation";
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { MouseEvent } from "react";
import { Archive, Calendar04, CheckCheck, ChevronDown, ChevronLeft, ChevronRight, Inbox, Mail, MailOpen, Paperclip, Star, Tag, Trash2 } from "@mailflare/plugin-sdk/host/components/icons";
import { useLanguage } from "@mailflare/plugin-sdk/host/components/language-provider";
import { Button } from "@mailflare/plugin-sdk/host/components/ui/button";
import { Checkbox } from "@mailflare/plugin-sdk/host/components/ui/checkbox";
import { Tooltip } from "@mailflare/plugin-sdk/host/components/ui/tooltip";
import { useMailSearch } from "@mailflare/plugin-sdk/host/components/mail-search/mail-search-context";
import { useSelectedMailbox } from "@mailflare/plugin-sdk/host/components/mailbox-provider";
import { ALL_MAILBOXES_STORAGE_VALUE, getSelectedMailboxStorageKey } from "@mailflare/plugin-sdk/host/components/mailbox-provider-utils";
import { parseAccountIndexFromPath, withAccountPrefix } from "@mailflare/plugin-sdk/host/lib/auth/account-path";
import { authFetch } from "@mailflare/plugin-sdk/host/lib/auth/client";
import { getAvatarColorStyle } from "@mailflare/plugin-sdk/host/lib/avatar-colors";
import { clearMessageCountsCache, clearMessageListCache, fetchMessageList, getMessageQueryParams } from "@mailflare/plugin-sdk/host/hooks/utils";
import { dispatchMessagesChanged } from "@mailflare/plugin-sdk/host/lib/messages/change-events";
import { usePageLoading } from "@mailflare/plugin-sdk/host/components/page-loading";
import { formatScheduledSendTime } from "@mailflare/plugin-sdk/host/components/messages/scheduled-send-utils";
import { useHasHover, useIsMobile } from "@mailflare/plugin-sdk/host/components/sidebar-mobile-utils";
import { useMessageCounts } from "@mailflare/plugin-sdk/host/hooks/use-message-counts";
import { useMessages } from "../../hooks/use-messages";
import type { BulkMessageAction } from "@mailflare/plugin-sdk/host/app/api/messages/bulk/types";
import type { Message } from "@mailflare/plugin-sdk/host/hooks/types";
import { setMessageDragData } from "@mailflare/plugin-sdk/host/lib/messages/drag-utils";
import { BulkMessageToolbar } from "./bulk-message-toolbar";
import { MessageListRefreshButton } from "./message-list-refresh-button";
import { useMessageListState } from "./message-list-state";
import { MessageListPages } from "./message-list-pages";
import { MessageListSkeleton } from "./message-list-skeleton";
import type { MessageListPageData } from "./message-list-pages-types";
import { getEmptyPageOffset } from "./page-offset";
import { SwipeableRow } from "./swipeable-row";
import { MessageListRowActions } from "./message-list-row-actions";
import { MessageRowContextMenu, type RowContextMenuState } from "./message-row-context-menu";
import { dispatchMessageCountsDelta, toggleMessageStar } from "./message-list-row-actions-utils";
import { useMessageNavigation } from "./message-navigation";
import { rememberOpenedUnreadMessage } from "./message-detail-navigation-utils";
import { useConversationView } from "@mailflare/plugin-sdk/host/components/messages/use-conversation-view";
import { useListDensity } from "@mailflare/plugin-sdk/host/components/messages/use-list-density";
import { useShowSenderAvatars } from "@mailflare/plugin-sdk/host/components/messages/use-show-sender-avatars";
import { buildMailSearchQuery, parseMailSearchFilters } from "../mail-search/mail-search-filter-utils";
import { PluginListIndicators } from "../../plugins/list-indicators";
import { MessageNotesPopover, NoteBadge } from "./message-notes-popover";
import { LabelChips } from "../labels/label-chips";
import { setConversationLabel } from "../../lib/labels/client";
import type { MessageFolderConfig, MessageFolderPageProps, MessageListRowProps, RowMessageAction } from "@mailflare/plugin-sdk/host/components/messages/types";
import {
	formatMessageListTimestamp,
	getMessageParty,
	getMessagePartyClassName,
	getMessagePreview,
	getUnreadFlipCount,
	isMessageListRowUnread,
	formatEmailPageTitle,
	getMailboxAddress,
	runBulkMessageAction,
	emptyMessageFolder,
} from "@mailflare/plugin-sdk/host/components/messages/utils";
import {
	getEmptyFolderConfirmText,
	getEmptyFolderLabel,
	getPermanentDeleteFolderLabel,
	getPermanentDeleteConfirmText,
	PartialDeleteError,
	supportsPermanentDelete,
} from "@mailflare/plugin-sdk/host/lib/messages/permanent-delete-utils";
import clsx from "clsx";
import { DueFollowUps } from "../follow-ups/due-follow-ups";
import { MailStorageMeter } from "../mail-storage-meter";
import { getUserTimeZone, zonedDateFields } from "@mailflare/plugin-sdk/host/lib/time/utils";
import { moveMessagesToCategory } from "../../lib/promotions/move-client";
import { canMoveCategory, moveTargetFor, showsPromotionChip } from "@mailflare/plugin-sdk/host/lib/promotions/move-utils";
import { hasActivePromotions, mergeUnreadDeltas, negateUnreadDeltas, unreadDeltas, type UnreadDeltas } from "@mailflare/plugin-sdk/host/lib/promotions/ui-utils";

const pageSize = 25;

function resetScrollTop(element: HTMLDivElement | null) {
	if (element) element.scrollTop = 0;
}

function supportsRowActions(folder: MessageFolderConfig["folder"]): boolean {
	return folder === "inbox" || folder === "promotions" || folder === "snoozed" || folder === "archived" || folder === "spam" || folder === "trash";
}

/** Whether the action takes the row out of the folder that is on screen. */
function removesMessageFromFolder(config: MessageFolderConfig, action: RowMessageAction): boolean {
	if (action === "archive" || action === "trash") return true;
	if (action === "spam") return config.folder !== "spam";
	if (action === "inbox") {
		return config.folder === "archived" || config.folder === "spam" || config.folder === "trash" || !!config.folderId;
	}
	if (action === "delete") return config.folder === "trash" || config.folder === "spam";
	return false;
}

function getRowMessageIds(message: Message): string[] {
	return message.threadMessageIds ?? [message.id];
}

/** Whether the browser is still showing this message in this folder's reader. */
function isCurrentMessageRoute(hrefPrefix: string, messageId: string): boolean {
	if (typeof window === "undefined") return false;
	const pathname = window.location.pathname.replace(/\/+$/, "");
	const prefix = hrefPrefix.replace(/\/+$/, "");
	return pathname === `${prefix}/${encodeURIComponent(messageId)}`;
}

let todayCacheZone = "";
let todayCacheValue = "";
let todayCacheExpiresAt = 0;

function getTodayKey(): string {
	const zone = getUserTimeZone();
	const now = Date.now();
	if (todayCacheZone !== zone || now >= todayCacheExpiresAt) {
		todayCacheZone = zone;
		todayCacheExpiresAt = now + 60_000;
		todayCacheValue = zonedDateFields(new Date(now), zone).toISOString().slice(0, 10);
	}
	return todayCacheValue;
}

function getSenderAvatarInitial(label: string): string {
	const cleaned = label.trim().replace(/^[^a-zA-Z0-9\u00C0-\u024F\u0400-\u04FF]+/, "");
	return ((cleaned[0] || label.trim()[0] || "?")).toUpperCase();
}

function RowSelectAvatar({
	showAvatar,
	selected,
	anySelected,
	compact,
	density,
	initial,
	colorSeed,
	ariaLabel,
	onChange,
}: {
	showAvatar: boolean;
	selected: boolean;
	anySelected: boolean;
	compact: boolean;
	density: "compact" | "default" | "comfortable";
	initial: string;
	colorSeed: string;
	ariaLabel: string;
	onChange: (checked: boolean) => void;
}) {
	if (!showAvatar) {
		return (
			<Checkbox
				checked={selected}
				onChange={(event) => onChange(event.target.checked)}
				className={compact ? "mt-1 h-4 w-4 rounded border-neutral-300" : "relative z-10 h-4 w-4 rounded border-neutral-300"}
				aria-label={ariaLabel}
			/>
		);
	}

	const showCheckbox = selected || anySelected;
	const sizeClass = compact
		? density === "compact"
			? "mt-0.5 h-7 w-7 text-[11px]"
			: "mt-0.5 h-8 w-8 text-xs"
		: density === "compact"
			? "h-6 w-6 text-[10px]"
			: "h-7 w-7 text-[11px]";

	return (
		<span className={clsx("relative z-10 flex shrink-0 items-center justify-center", sizeClass)}>
			<span
				aria-hidden="true"
				style={getAvatarColorStyle(colorSeed)}
				className={clsx(
					"pointer-events-none absolute inset-0 flex items-center justify-center rounded-full font-semibold transition-opacity duration-150",
					showCheckbox ? "opacity-0" : "opacity-100 group-hover:opacity-0 group-focus-within:opacity-0",
				)}
			>
				{initial}
			</span>
			<Checkbox
				checked={selected}
				onChange={(event) => onChange(event.target.checked)}
				className={clsx(
					"relative z-10 h-4 w-4 rounded border-neutral-300 transition-opacity duration-150",
					showCheckbox ? "opacity-100" : "opacity-0 group-hover:opacity-100 focus-visible:opacity-100",
				)}
				aria-label={ariaLabel}
			/>
		</span>
	);
}

function MessageListRowComponent({
	message,
	config,
	hrefPrefix,
	selected,
	anySelected = false,
	active = false,
	opening = false,
	compact = false,
	density = "default",
	showSenderAvatar = true,
	currentAccountName,
	onSelectedChange,
	onMessageAction,
	onContextMenu,
	onOpening,
	onSnoozeChange,
	showCompactRowActions = false,
	dragMessageIds,
	todayKey,
	promotionMode,
	canMovePromotions = false,
	mailboxBadge = null,
}: MessageListRowProps) {
	const { t } = useLanguage();
	const [read, setRead] = useState(message.read);
	const [threadUnread, setThreadUnread] = useState(message.threadUnread);
	const [starred, setStarred] = useState(message.starred);
	// Follow server updates to each flag independently, keeping local optimistic values otherwise.
	const [prevFlags, setPrevFlags] = useState({ read: message.read, threadUnread: message.threadUnread, starred: message.starred });
	if (message.read !== prevFlags.read || message.threadUnread !== prevFlags.threadUnread || message.starred !== prevFlags.starred) {
		setPrevFlags({ read: message.read, threadUnread: message.threadUnread, starred: message.starred });
		if (message.read !== prevFlags.read) setRead(message.read);
		if (message.threadUnread !== prevFlags.threadUnread) setThreadUnread(message.threadUnread);
		if (message.starred !== prevFlags.starred) setStarred(message.starred);
	}
	const rowMessage = useMemo(
		() => ({ ...message, read, starred, threadUnread }),
		[message, read, starred, threadUnread],
	);
	const unread = isMessageListRowUnread(rowMessage);
	const draggable = config.folder === "inbox" && message.direction === "inbound";
	const party = getMessageParty(rowMessage, config.folder, currentAccountName, t);
	const preview = getMessagePreview(rowMessage, config.folder, t);
	const href = `${hrefPrefix ?? config.hrefPrefix}/${message.id}`;
	const navigation = useMessageNavigation(href, rowMessage);

	// Which folder counts a read flip on this row moves; see unreadDeltas.
	const rowDeltas = useCallback((flip: number) => unreadDeltas({ folder: config.folder, folderId: config.folderId, mode: promotionMode, category: message.category }, flip), [config.folder, config.folderId, promotionMode, message.category]);

	const runRowAction = useCallback(async (action: RowMessageAction) => {
		const previousRead = read;
		const previousThreadUnread = threadUnread;
		const unreadDelta = action !== "read" && action !== "unread"
			? null
			: rowDeltas(getUnreadFlipCount(rowMessage, action === "read") * (action === "read" ? -1 : 1));
		if (action === "read") setRead(true);
		if (action === "unread") setRead(false);
		// Grouped rows derive their unread styling from the thread count, so it must change with the row.
		if (message.threadMessageIds) {
			if (action === "read") setThreadUnread(0);
			if (action === "unread") setThreadUnread(message.threadMessageIds.length);
		}
		if (unreadDelta) dispatchMessageCountsDelta(unreadDelta);
		try {
			await onMessageAction(message.id, action);
		} catch (error) {
			if (action === "read" || action === "unread") {
				setRead(previousRead);
				setThreadUnread(previousThreadUnread);
				if (unreadDelta) dispatchMessageCountsDelta(negateUnreadDeltas(unreadDelta)!);
			}
			throw error;
		}
	}, [message.id, message.threadMessageIds, onMessageAction, read, rowDeltas, rowMessage, threadUnread]);

	const promotionTarget = canMovePromotions ? moveTargetFor(message.category) : undefined;
	const moveToCategory = useCallback(() => {
		if (!promotionTarget) return;
		void moveMessagesToCategory({ messageIds: getRowMessageIds(message), target: promotionTarget, mailboxId: message.mailboxId, senderAddress: message.senderAddress });
	}, [message, promotionTarget]);
	const promotionChip = showsPromotionChip({ folder: config.folder, folderId: config.folderId, mode: promotionMode, category: message.category })
		? <span className="ms-2 inline-flex shrink-0 items-center rounded-md bg-amber-50 px-1.5 text-[11px] font-medium leading-5 text-amber-800 ring-1 ring-inset ring-amber-200">{t("promotions.chip")}</span>
		: null;
	const mailboxPill = mailboxBadge ? (
		<span
			className="inline-flex max-w-[104px] shrink-0 items-center rounded-md px-1.5 py-0.5 text-[10px] font-semibold leading-3.5"
			style={getAvatarColorStyle(mailboxBadge.colorSeed)}
			title={mailboxBadge.colorSeed}
		>
			<span className="truncate">{mailboxBadge.label}</span>
		</span>
	) : null;

	const swipeable = compact && (config.folder === "inbox" || config.folder === "snoozed") && message.direction === "inbound";

	function onMessageNavigate(event: MouseEvent<HTMLAnchorElement>) {
		const plainClick = !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
		if (plainClick) onOpening?.(message.id);
		if (!read && plainClick) {
			rememberOpenedUnreadMessage(message.id);
			const previousThreadUnread = threadUnread;
			setRead(true);
			if (previousThreadUnread !== undefined) setThreadUnread(Math.max(0, previousThreadUnread - 1));
			const openDelta = message.direction === "inbound" ? rowDeltas(-1) : null;
			if (openDelta) dispatchMessageCountsDelta(openDelta);
			void runBulkMessageAction([message.id], "read", false, undefined, { undo: false }).catch(() => {
				setRead(false);
				setThreadUnread(previousThreadUnread);
				if (openDelta) dispatchMessageCountsDelta(negateUnreadDeltas(openDelta)!);
			});
		}
		navigation.onNavigate(event, !read);
	}

	const compactDensityClass = density === "compact"
		? "gap-2.5 py-2"
		: density === "comfortable"
			? "gap-3.5 py-4"
			: "gap-3 py-3";
	const desktopDensityClass = density === "compact"
		? "min-h-8 py-0.5 text-[13px]"
		: density === "comfortable"
			? "min-h-13 py-1.5 text-sm"
			: "min-h-10 text-sm";
	const avatarSeed = (config.folder === "sent" || config.folder === "drafts" || config.folder === "scheduled")
		? (message.toAddr || party)
		: (message.fromAddr || party);
	const avatarInitial = getSenderAvatarInitial(party);

	if (compact) {
		const compactRow = (
			<div
				role={swipeable ? undefined : "listitem"}
				onContextMenu={(event) => onContextMenu?.(event, rowMessage, href, party)}
				className={`group relative grid ${showSenderAvatar ? "grid-cols-[32px_minmax(0,1fr)]" : "grid-cols-[20px_minmax(0,1fr)]"} border-l-2 px-4 bg-(--row-bg) transition-colors ${compactDensityClass} ${active || opening
					? "border-l-emerald-600 [--row-bg:var(--color-emerald-50)]"
					: selected
						? "border-l-transparent [--row-bg:var(--color-neutral-50)]"
						: "border-l-transparent [--row-bg:var(--color-white)] hover:[--row-bg:var(--color-neutral-50)] focus-within:[--row-bg:var(--color-neutral-50)]"
					} ${draggable ? "cursor-grab active:cursor-grabbing" : ""}`}
				draggable={draggable}
				onDragStart={(event) => {
					if (!draggable) return;
					setMessageDragData(event.dataTransfer, { messageIds: dragMessageIds ?? message.threadMessageIds ?? [message.id] });
				}}
			>
				<RowSelectAvatar
					showAvatar={showSenderAvatar}
					selected={selected}
					anySelected={anySelected}
					compact
					density={density}
					initial={avatarInitial}
					colorSeed={avatarSeed}
					ariaLabel={t("list.selectFrom", { sender: party })}
					onChange={(checked) => onSelectedChange(message.id, checked)}
				/>
				<Link
					href={href}
					onClick={config.folder === "drafts" ? undefined : onMessageNavigate}
					onPointerEnter={config.folder === "drafts" ? undefined : navigation.prefetch}
					onPointerLeave={config.folder === "drafts" ? undefined : navigation.cancelPrefetch}
					onFocus={config.folder === "drafts" ? undefined : navigation.prefetch}
					onBlur={config.folder === "drafts" ? undefined : navigation.cancelPrefetch}
					onTouchStart={config.folder === "drafts" ? undefined : navigation.prefetchNow}
					aria-current={active ? "true" : undefined}
					className="min-w-0"
				>
					<span className="flex items-baseline justify-between gap-3">
						<span className={clsx(unread && "font-semibold", getMessagePartyClassName(rowMessage, config.folder))}>
							{unread && <span className="sr-only">{t("list.unread")} </span>}
							{party}

							{(message.threadCount ?? 1) > 1 && (
								<span className="ml-2 text-xs font-normal text-neutral-500">{message.threadCount}</span>
							)}
							<NoteBadge count={message.noteCount} className="ml-2" />
							{promotionChip}
						</span>
						<span className={clsx(unread ? "font-medium" : "text-neutral-500", "shrink-0 text-[11px]", "flex flex-row items-center gap-1.5")}>
							{starred && <Star role="img" aria-label={t("list.starred")} weight="fill" className="h-3 w-3 text-amber-400" />}
							<PluginListIndicators plugins={message.plugins} />
							{message.hasAttachments && <Paperclip role="img" aria-label={t("search.filters.hasAttachment")} className="h-3 w-3 shrink-0 text-fg-muted" />}
							{message.hasInvite && <Calendar04 role="img" aria-label={t("list.hasInvite")} className="inline-block align-text-bottom" size={12} />}
							{message.scheduledAt ? formatScheduledSendTime(message.scheduledAt, t) : formatMessageListTimestamp(message.createdAt, todayKey)}
						</span>
					</span>
					<span
						className={`mt-1 block truncate text-sm ${unread ? "font-semibold text-neutral-900" : "text-neutral-700"
							}`}
					>
						<span className="inline-flex min-w-0 max-w-full items-center gap-1.5">
							{mailboxPill}
							<LabelChips labels={message.labels} />
							<span className="truncate">{message.subject ?? t("list.noSubject")}</span>
						</span>
					</span>
					<span className="mt-0.5 block truncate text-xs leading-5 text-neutral-500">
						{preview}
					</span>
				</Link>
				{showCompactRowActions && supportsRowActions(config.folder) && message.direction === "inbound" && (
					<MessageListRowActions
						message={rowMessage}
						folder={config.folder}
						folderId={config.folderId}
						onAction={runRowAction}
						compact
						onSnoozeChange={onSnoozeChange}
						promotionTarget={promotionTarget}
						onPromotionMove={moveToCategory}
					/>
				)}
			</div>
		);
		if (!swipeable) return compactRow;
		return (
			<SwipeableRow
				role="listitem"
				startAction={{
					label: read ? t("list.markUnread") : t("list.markRead"),
					icon: read ? Mail : MailOpen,
					className: "bg-emerald-600",
					onTrigger: () => void runRowAction(read ? "unread" : "read").catch(() => undefined),
				}}
				endAction={{
					label: t("common.archive"),
					icon: Archive,
					className: "bg-emerald-600",
					onTrigger: () => void runRowAction("archive").catch(() => undefined),
				}}
			>
				{compactRow}
			</SwipeableRow>
		);
	}

	const className =
		`group relative grid w-full ${showSenderAvatar ? "grid-cols-[28px_32px_minmax(160px,80px)_1fr_auto]" : "grid-cols-[24px_32px_minmax(160px,80px)_1fr_auto]"} items-center gap-3 px-6 text-left hover:z-10 hover:bg-neutral-100 hover:shadow-sm has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-inset has-[a:focus-visible]:ring-emerald-600 ${desktopDensityClass} ${active || selected || opening ? "bg-emerald-50" : ""
		} ${draggable ? "cursor-grab active:cursor-grabbing" : ""}`;
	const content = (
		<>
			<Tooltip label={starred ? t("list.starred") : t("list.notStarred")}>
				<Button
					type="button"
					variant="round"
					size="round"
					className="relative z-10"
					onClick={() => {
						void toggleMessageStar(message.id, !starred).then((result) => setStarred(result.starred)).catch(() => alertDialog(t("message.error.star")));
					}}
					aria-label={t("message.star")}
					aria-pressed={starred}
				>
					<Star weight={starred ? "fill" : undefined} className={`h-4 w-4 ${starred ? "text-amber-400" : "text-neutral-300"}`} />
				</Button>
			</Tooltip>
			<span className={clsx(unread && "font-semibold", getMessagePartyClassName(rowMessage, config.folder))}>
				{unread && <span className="sr-only">{t("list.unread")} </span>}
				{party}

				{(message.threadCount ?? 1) > 1 && (
					<span className="ml-2 text-xs text-neutral-500">{message.threadCount}</span>
				)}
			</span>
			<span className="flex min-w-0 items-center text-neutral-700">
				{/* A fixed slot keeps every subject aligned, with or without notes. */}
				<span className="w-11 shrink-0">
					{message.noteCount ? <MessageNotesPopover messageId={message.id} conversationKey={JSON.stringify([message.mailboxId, message.threadId ?? message.id])} count={message.noteCount} preview={message.notePreview} /> : null}
				</span>
				<Link
					href={href}
					onClick={config.folder === "drafts" ? undefined : onMessageNavigate}
					onPointerEnter={config.folder === "drafts" ? undefined : navigation.prefetch}
					onPointerLeave={config.folder === "drafts" ? undefined : navigation.cancelPrefetch}
					onFocus={config.folder === "drafts" ? undefined : navigation.prefetch}
					onBlur={config.folder === "drafts" ? undefined : navigation.cancelPrefetch}
					onTouchStart={config.folder === "drafts" ? undefined : navigation.prefetchNow}
					aria-current={active ? "true" : undefined}
					className="min-w-0 truncate focus-visible:outline-none after:absolute after:inset-0"
				>
					<span className={`inline-flex min-w-0 items-center gap-1.5 ${unread ? "font-semibold text-neutral-900" : ""}`}>
						{mailboxPill}
						<LabelChips labels={rowMessage.labels} />
						<span className="truncate">{rowMessage.subject ?? t("list.noSubject")}</span>
					</span>
					<span className="text-neutral-500"> - {getMessagePreview(rowMessage, config.folder, t)}</span>
				</Link>
				{promotionChip}
			</span>
			<time
				dateTime={message.createdAt}
				className={`min-w-[96px] whitespace-nowrap text-right text-xs group-hover:opacity-0 ${unread ? "font-semibold text-neutral-800" : "text-neutral-500"
					}`}
			>
				<PluginListIndicators plugins={message.plugins} />
				{message.hasAttachments && <Paperclip role="img" aria-label={t("search.filters.hasAttachment")} className="mr-1 inline-block h-3.5 w-3.5 align-text-bottom text-fg-muted" />}
				{message.hasInvite && <Calendar04 role="img" aria-label={t("list.hasInvite")} className="mr-1 inline-block h-3.5 w-3.5 align-text-bottom" />}
				{message.scheduledAt ? formatScheduledSendTime(message.scheduledAt, t) : formatMessageListTimestamp(message.createdAt, todayKey)}
			</time>
		</>
	);

	if (config.folder === "drafts") {
		return (
			<div role="listitem" className={className} onContextMenu={(event) => onContextMenu?.(event, rowMessage, href, party)}>
				<RowSelectAvatar
					showAvatar={showSenderAvatar}
					selected={selected}
					anySelected={anySelected}
					compact={false}
					density={density}
					initial={avatarInitial}
					colorSeed={avatarSeed}
					ariaLabel={t("list.selectMessage")}
					onChange={(checked) => onSelectedChange(message.id, checked)}
				/>
				{content}
			</div>
		);
	}

	return (
		<div
			role="listitem"
			className={className}
			onContextMenu={(event) => onContextMenu?.(event, rowMessage, href, party)}
			draggable={draggable}
			onDragStart={(event) => {
				if (!draggable) return;
				setMessageDragData(event.dataTransfer, { messageIds: dragMessageIds ?? message.threadMessageIds ?? [message.id] });
			}}
		>
			<RowSelectAvatar
				showAvatar={showSenderAvatar}
				selected={selected}
				anySelected={anySelected}
				compact={false}
				density={density}
				initial={avatarInitial}
				colorSeed={avatarSeed}
				ariaLabel={t("list.selectFrom", { sender: party })}
				onChange={(checked) => onSelectedChange(message.id, checked)}
			/>
			{content}
			{supportsRowActions(config.folder) && message.direction === "inbound" && (
				<MessageListRowActions
					message={rowMessage}
					folder={config.folder}
					folderId={config.folderId}
					onAction={runRowAction}
					onSnoozeChange={onSnoozeChange}
					promotionTarget={promotionTarget}
					onPromotionMove={moveToCategory}
				/>
			)}
		</div>
	);
}

const MessageListRow = memo(MessageListRowComponent);

export function MessageFolderPage({
	config,
	compact = false,
	selectedMessageId,
}: MessageFolderPageProps) {
	const { t } = useLanguage();
	const title = config.titleKey ? t(config.titleKey) : config.title;
	const { selectedMailbox, mailboxes: accessibleMailboxes, allMailboxes = false, isLoading: mailboxesLoading } = useSelectedMailbox();
	const effectiveMailboxId = allMailboxes ? undefined : selectedMailbox?.id;
	const { query, setQuery } = useMailSearch();
	const pathname = usePathname();
	const accountIndex = parseAccountIndexFromPath(pathname);
	const resolvedHrefPrefix = withAccountPrefix(config.hrefPrefix, accountIndex);
	const router = useRouter();
	const [contextMenu, setContextMenu] = useState<RowContextMenuState | null>(null);
	const isMobile = useIsMobile();
	const hasHover = useHasHover();
	const compactRowActions = compact && hasHover;
	// Row actions can resolve after the reader has moved. Compare against the
	// message that is open now, not the one that was open when the request began.
	const selectedMessageIdRef = useRef(selectedMessageId);
	const listState = useMessageListState();

	useLayoutEffect(() => {
		selectedMessageIdRef.current = selectedMessageId;
	}, [selectedMessageId]);
	const usesSharedListState = listState !== null;
	const [internalOffset, setInternalOffset] = useState(0);
	const [internalSelectedMessages, setInternalSelectedMessages] = useState<
		Array<{ id: string; read: boolean }>
	>([]);
	const [internalUnreadOnly, setInternalUnreadOnly] = useState(false);
	const [pendingBulkAction, setPendingBulkAction] = useState(false);
	const [emptyingFolder, setEmptyingFolder] = useState(false);
	const [markingAllRead, setMarkingAllRead] = useState(false);
	const [actionError, setActionError] = useState<string | null>(null);
	const [selectMenuOpen, setSelectMenuOpen] = useState(false);
	const selectMenuRef = useRef<HTMLDivElement | null>(null);
	const [openingMessageId, setOpeningMessageId] = useState<string | null>(null);
	const openingTimer = useRef<number | null>(null);
	const [conversationView] = useConversationView();
	const [listDensity] = useListDensity();
	const [showSenderAvatars] = useShowSenderAvatars();
	const visibleOpeningMessageId = openingMessageId === selectedMessageId ? null : openingMessageId;
	const todayKey = getTodayKey();

	useEffect(() => () => {
		if (openingTimer.current) window.clearTimeout(openingTimer.current);
	}, []);

	useEffect(() => {
		if (!selectMenuOpen) return;
		const onPointerDown = (event: Event) => {
			if (!selectMenuRef.current?.contains(event.target as Node)) setSelectMenuOpen(false);
		};
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape") setSelectMenuOpen(false);
		};
		document.addEventListener("mousedown", onPointerDown);
		document.addEventListener("keydown", onKeyDown);
		return () => {
			document.removeEventListener("mousedown", onPointerDown);
			document.removeEventListener("keydown", onKeyDown);
		};
	}, [selectMenuOpen]);

	const markMessageOpening = useCallback((messageId: string) => {
		setOpeningMessageId(messageId);
		if (openingTimer.current) window.clearTimeout(openingTimer.current);
		openingTimer.current = window.setTimeout(() => setOpeningMessageId(null), 3000);
	}, []);
	const grouped = conversationView && config.folder !== "drafts";
	const offset = listState?.offset ?? internalOffset;
	const setOffset = listState?.setOffset ?? setInternalOffset;
	const selectedMessages = listState?.selectedMessages ?? internalSelectedMessages;
	const setSelectedMessages = listState?.setSelectedMessages ?? setInternalSelectedMessages;
	const unreadOnly = listState?.unreadOnly ?? internalUnreadOnly;
	const setUnreadOnly = listState?.setUnreadOnly ?? setInternalUnreadOnly;
	const parsedSearch = useMemo(() => parseMailSearchFilters(query), [query]);
	const quickFiltersVisible = !["drafts", "trash", "spam", "scheduled"].includes(config.folder);
	const showUnreadChip = config.folder !== "sent";
	const showStarredChip = config.folder !== "starred";
	const isUnreadQuickActive = config.folder === "inbox" ? unreadOnly || parsedSearch.read === "unread" : parsedSearch.read === "unread";
	const isAttachmentQuickActive = parsedSearch.hasAttachment;
	const isStarredQuickActive = showStarredChip && parsedSearch.starred;
	const hasAnyQuickFilter = isUnreadQuickActive || isAttachmentQuickActive || isStarredQuickActive;

	function activatePrimaryTab() {
		if (config.folder === "promotions" && !config.folderId && !config.labelId) {
			router.push(withAccountPrefix("/inbox", accountIndex));
			return;
		}
		if (config.folder === "inbox" && unreadOnly) setUnreadOnly(false);
		const next = buildMailSearchQuery({
			...parsedSearch,
			read: parsedSearch.read === "unread" ? "any" : parsedSearch.read,
			hasAttachment: false,
			starred: showStarredChip ? false : parsedSearch.starred,
		});
		if (next !== query) setQuery(next);
	}

	function activateUnreadTab() {
		if (isUnreadQuickActive && !isAttachmentQuickActive && !isStarredQuickActive) {
			activatePrimaryTab();
			return;
		}
		if (config.folder === "inbox") {
			setUnreadOnly(true);
			const next = buildMailSearchQuery({
				...parsedSearch,
				read: parsedSearch.read === "unread" ? "any" : parsedSearch.read,
				hasAttachment: false,
				starred: showStarredChip ? false : parsedSearch.starred,
			});
			if (next !== query) setQuery(next);
			return;
		}
		setQuery(buildMailSearchQuery({
			...parsedSearch,
			read: "unread",
			hasAttachment: false,
			starred: showStarredChip ? false : parsedSearch.starred,
		}));
	}

	function activateAttachmentTab() {
		if (isAttachmentQuickActive && !isUnreadQuickActive && !isStarredQuickActive) {
			activatePrimaryTab();
			return;
		}
		if (config.folder === "inbox" && unreadOnly) setUnreadOnly(false);
		setQuery(buildMailSearchQuery({
			...parsedSearch,
			read: parsedSearch.read === "unread" ? "any" : parsedSearch.read,
			hasAttachment: true,
			starred: showStarredChip ? false : parsedSearch.starred,
		}));
	}

	function activateStarredTab() {
		if (isStarredQuickActive && !isUnreadQuickActive && !isAttachmentQuickActive) {
			activatePrimaryTab();
			return;
		}
		if (config.folder === "inbox" && unreadOnly) setUnreadOnly(false);
		setQuery(buildMailSearchQuery({
			...parsedSearch,
			read: parsedSearch.read === "unread" ? "any" : parsedSearch.read,
			hasAttachment: false,
			starred: true,
		}));
	}
	// The split-view list scrolls continuously; the full-width list is paged.
	const lazy = compact;
	const listFilters = {
		query,
		limit: pageSize,
		offset: lazy ? 0 : offset,
		read: unreadOnly ? "unread" as const : "all" as const,
		group: grouped ? "thread" as const : undefined,
		labelId: config.labelId,
	};
	useEffect(() => {
		if (!mailboxesLoading || config.folder !== "inbox" || config.folderId) return;
		const rememberedMailbox = localStorage.getItem(getSelectedMailboxStorageKey());
		if (!rememberedMailbox) return;
		const preloadMailboxId = rememberedMailbox === ALL_MAILBOXES_STORAGE_VALUE ? undefined : rememberedMailbox;
		const params = getMessageQueryParams(config.folder, preloadMailboxId, {
			query,
			limit: pageSize,
			offset: lazy ? 0 : offset,
			read: unreadOnly ? "unread" : "all",
			group: grouped ? "thread" : undefined,
			labelId: config.labelId,
		});
		void fetchMessageList(params).catch(() => {});
	}, [config.folder, config.folderId, config.labelId, grouped, lazy, mailboxesLoading, offset, query, unreadOnly]);
	const { messages: firstPage, isLoading, total, messageTotal, limit, updateMessages: updateFirstPage } = useMessages(config.folder, effectiveMailboxId, listFilters, !mailboxesLoading, config.folderId);
	const viewKey = [query, effectiveMailboxId ?? "__all__", config.folder, config.folderId ?? "", config.labelId ?? "", grouped, unreadOnly].join("\u0000");
	const [loadedPages, setLoadedPages] = useState<{ key: string; pages: Record<number, MessageListPageData> }>({ key: viewKey, pages: {} });
	const pages = useMemo(() => lazy && loadedPages.key === viewKey ? loadedPages.pages : {}, [lazy, loadedPages, viewKey]);
	const setPageData = useCallback((index: number, data: MessageListPageData | null) => {
		setLoadedPages((current) => {
			const next = { ...(current.key === viewKey ? current.pages : {}) };
			if (data) next[index] = data;
			else delete next[index];
			return { key: viewKey, pages: next };
		});
	}, [viewKey]);
	/** Every loaded message. A page boundary can briefly repeat a row while pages refetch. */
	const messages = useMemo(() => {
		const later = Object.keys(pages).map(Number).sort((a, b) => a - b).flatMap((index) => pages[index].messages);
		if (later.length === 0) return firstPage;
		return Array.from(new Map([...firstPage, ...later].map((message) => [message.id, message])).values());
	}, [firstPage, pages]);
	const updateMessages = useCallback((updater: (current: Message[]) => Message[]) => {
		updateFirstPage(updater);
		for (const page of Object.values(pages)) page.updateMessages(updater);
	}, [updateFirstPage, pages]);
	const [scrollElement, setScrollElement] = useState<HTMLDivElement | null>(null);
	useEffect(() => {
		resetScrollTop(scrollElement);
	}, [viewKey, scrollElement]);
	const { counts, isLoading: countsLoading } = useMessageCounts(effectiveMailboxId, !mailboxesLoading);
	const getPromotionMode = useCallback((message: Message): "show" | "separate" | undefined => counts.promotionModes?.[message.mailboxId ?? ""], [counts.promotionModes]);
	// Only received mail in Inbox or Promotions moves between them, in mailboxes with Promotions on that the user manages.
	const canMovePromotions = useCallback((message: Message) => (config.folder === "promotions" || (config.folder === "inbox" && !config.folderId)) && canMoveCategory({
		mode: counts.promotionModes?.[message.mailboxId ?? ""],
		permission: accessibleMailboxes.find((mailbox) => mailbox.id === message.mailboxId)?.permission,
		direction: message.direction,
		status: message.status,
	}), [accessibleMailboxes, config.folder, config.folderId, counts.promotionModes]);
	// Promotions with every mailbox off is empty by design; say so and point at the setting.
	const promotionsOff = config.folder === "promotions" && !mailboxesLoading && !countsLoading && !hasActivePromotions(counts.promotionModes);
	usePageLoading(mailboxesLoading || isLoading, true);
	const headerIcons = config.headerIcons ?? [];
	const hasActiveFilters = !!query.trim();
	const labelKey = config.labelId ?? config.folderId;
	const folderCount = labelKey
		? counts.customFolders[labelKey]
		: counts.folders[config.folder];
	const titleTotal = folderCount?.total ?? total;
	const titleUnread = folderCount?.unread ?? 0;
	const mailboxAddress = allMailboxes ? null : getMailboxAddress(selectedMailbox);
	const currentAccountName = allMailboxes ? undefined : (selectedMailbox?.displayName ?? selectedMailbox?.localPart);
	const mailboxBadgeMap = useMemo(() => {
		if (!allMailboxes || accessibleMailboxes.length <= 1) return null;
		const map = new Map<string, { label: string; colorSeed: string }>();
		for (const mailbox of accessibleMailboxes) {
			const address = `${mailbox.localPart}@${mailbox.hostname}`;
			const label = mailbox.displayName?.trim() || mailbox.localPart;
			map.set(mailbox.id, { label, colorSeed: address });
		}
		return map;
	}, [accessibleMailboxes, allMailboxes]);
	const selectedIds = useMemo(
		() => selectedMessages.map((message) => message.id),
		[selectedMessages],
	);
	const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);
	const hasUnreadSelection = selectedMessages.some((message) => !message.read);
	const allVisibleSelected = messages.length > 0 && messages.every((message) => selectedIdSet.has(message.id));
	// In conversation view a row stands for every message of its thread in this
	// folder, so actions and drags carry all of them.
	const expandSelectedIds = useCallback(
		(ids: string[]) =>
			ids.flatMap((id) => getRowMessageIds(messages.find((message) => message.id === id) ?? { id } as Message)),
		[messages],
	);
	const selectedDragIds = useMemo(() => expandSelectedIds(selectedIds), [expandSelectedIds, selectedIds]);

	// A split-layout list keeps this state in MessageSplitLayout, which resets
	// it when the list view changes. Standalone lists (drafts) own it here.
	useEffect(() => {
		if (usesSharedListState) return;
		setOffset(0);
		setSelectedMessages([]);
	}, [usesSharedListState, query, effectiveMailboxId, config.folder, config.folderId, unreadOnly, grouped, setOffset, setSelectedMessages]);

	const previousOffset = useRef(offset);
	useEffect(() => {
		if (previousOffset.current === offset) return;
		previousOffset.current = offset;
		setSelectedMessages([]);
	}, [offset, setSelectedMessages]);

	useEffect(() => {
		const originalTitle = document.title;
		return () => {
			document.title = originalTitle;
		};
	}, []);

	useEffect(() => {
		if (mailboxesLoading) return;
		document.title = formatEmailPageTitle({
			location: title,
			inbox: config.folder === "inbox" && !config.folderId,
			total: titleTotal,
			unread: titleUnread,
			emailAddress: mailboxAddress,
		});
	}, [title, config.folder, config.folderId, mailboxAddress, mailboxesLoading, titleTotal, titleUnread]);

	useEffect(() => {
		if (isLoading) return;
		setSelectedMessages((current) => {
			const remaining = current.filter((item) => messages.some((message) => message.id === item.id));
			return remaining.length === current.length ? current : remaining;
		});
	}, [messages, isLoading, setSelectedMessages]);

	useEffect(() => {
		if (lazy || isLoading || messages.length > 0) return;
		const nextOffset = getEmptyPageOffset(offset, total, limit);
		if (nextOffset === null) return;
		setOffset(nextOffset);
	}, [lazy, isLoading, offset, messages.length, total, limit, setOffset]);

	const updateSelectedMessage = useCallback((messageId: string, selected: boolean) => {
		const message = messages.find((item) => item.id === messageId);
		if (!message) return;

		setSelectedMessages((current) => {
			if (!selected) return current.filter((item) => item.id !== messageId);
			if (current.some((item) => item.id === messageId)) return current;
			return [...current, { id: message.id, read: message.read && !(message.threadUnread ?? 0), threadMessageIds: message.threadMessageIds }];
		});
	}, [messages, setSelectedMessages]);

	const handleMessageAction = useCallback((messageId: string, action: RowMessageAction) => {
		setActionError(null);
		const affectedIds = expandSelectedIds([messageId]);
		return runBulkMessageAction(affectedIds, action, action !== "read" && action !== "unread").then(() => {
			const currentSelectedMessageId = selectedMessageIdRef.current;
			if (!currentSelectedMessageId || !removesMessageFromFolder(config, action)) return;
			if (!affectedIds.includes(currentSelectedMessageId)) return;
			if (isCurrentMessageRoute(resolvedHrefPrefix, currentSelectedMessageId)) router.push(resolvedHrefPrefix);
		}).catch((error) => {
			setActionError(error instanceof PartialDeleteError ? t("actions.error.deleteSkipped") : t("actions.error.update"));
			throw error;
		});
	}, [config, expandSelectedIds, resolvedHrefPrefix, router, t]);

	const handleSnoozeChange = useCallback((messageId: string, snoozed: boolean) => {
		const currentSelectedMessageId = selectedMessageIdRef.current;
		if (!currentSelectedMessageId || messageId !== currentSelectedMessageId) return;
		const removesOpenMessage = snoozed
			? config.folder === "inbox" && !config.folderId
			: config.folder === "snoozed";
		if (removesOpenMessage && isCurrentMessageRoute(resolvedHrefPrefix, currentSelectedMessageId)) router.push(resolvedHrefPrefix);
	}, [config.folder, config.folderId, resolvedHrefPrefix, router]);

	function toggleAllVisible(selected: boolean) {
		const visibleIds = new Set(messages.map((message) => message.id));
		setSelectedMessages((current) => {
			if (!selected) {
				return current.filter((message) => !visibleIds.has(message.id));
			}

			const next = new Map(current.map((message) => [message.id, message]));
			for (const message of messages) {
				next.set(message.id, { id: message.id, read: message.read && !(message.threadUnread ?? 0), threadMessageIds: message.threadMessageIds });
			}
			return Array.from(next.values());
		});
	}

	function selectByPreset(preset: "all" | "none" | "read" | "unread" | "starred") {
		setSelectMenuOpen(false);
		if (preset === "all") {
			toggleAllVisible(true);
			return;
		}
		if (preset === "none") {
			setSelectedMessages([]);
			return;
		}
		const matching = messages.filter((message) => {
			const unreadRow = isMessageListRowUnread(message);
			if (preset === "unread") return unreadRow;
			if (preset === "read") return !unreadRow;
			return message.starred;
		});
		setSelectedMessages(
			matching.map((message) => ({
				id: message.id,
				read: message.read && !(message.threadUnread ?? 0),
				threadMessageIds: message.threadMessageIds,
			})),
		);
	}

	const permanentDeleteFolder = !allMailboxes && !config.folderId && supportsPermanentDelete(config.folder) ? config.folder : null;
	async function emptyFolder() {
		if (!permanentDeleteFolder || !selectedMailbox?.id) return;
		if (!await confirmDestructive(getEmptyFolderConfirmText(permanentDeleteFolder, titleTotal, t))) return;
		setEmptyingFolder(true);
		try {
			await emptyMessageFolder(selectedMailbox.id, permanentDeleteFolder);
			setOffset(0);
		} catch (error) {
			console.error(error);
			void alertDialog(t("list.emptyFailed", { folder: getPermanentDeleteFolderLabel(permanentDeleteFolder, t) }));
		} finally {
			setEmptyingFolder(false);
		}
	}

	const supportsMarkAllRead = !["drafts", "sent", "scheduled"].includes(config.folder);
	const visibleUnreadCount = useMemo(
		() => messages.reduce((sum, message) => sum + (isMessageListRowUnread(message) ? Math.max(1, message.threadUnread ?? 1) : 0), 0),
		[messages],
	);
	const markableUnreadCount = Math.max(titleUnread, visibleUnreadCount);
	const showMarkAllRead = supportsMarkAllRead && !isLoading && markableUnreadCount > 0;

	async function markAllRead() {
		if (!showMarkAllRead || markingAllRead) return;
		const confirmed = await confirmDialog({
			title: t("list.markAllRead"),
			message: t("list.markAllReadConfirm", { count: markableUnreadCount }),
			confirmLabel: t("list.markAllRead"),
		});
		if (!confirmed) return;

		setMarkingAllRead(true);
		setActionError(null);
		try {
			const response = await authFetch("/api/messages/mark-all-read", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					folder: config.folder,
					mailboxId: effectiveMailboxId ?? null,
					folderId: config.folderId ?? null,
					labelId: config.labelId ?? null,
				}),
			});
			if (!response.ok) throw new Error("Failed to mark all as read");
			updateMessages((current) =>
				current.map((message) => ({
					...message,
					read: true,
					...(message.threadMessageIds ? { threadUnread: 0 } : {}),
				})),
			);
			clearMessageListCache();
			clearMessageCountsCache();
			dispatchMessagesChanged();
			window.dispatchEvent(new Event("quetzalmail:message-counts-changed"));
		} catch (error) {
			console.error(error);
			setActionError(t("list.markAllReadFailed"));
		} finally {
			setMarkingAllRead(false);
		}
	}

	useEffect(() => {
		if (!actionError) return;
		const timer = setTimeout(() => setActionError(null), 6000);
		return () => clearTimeout(timer);
	}, [actionError]);

	async function runSelectedActionReportingErrors(action: BulkMessageAction, folderId?: string) {
		setActionError(null);
		try {
			await runSelectedAction(action, folderId);
		} catch (error) {
			setActionError(error instanceof PartialDeleteError ? t("actions.error.deleteSkipped") : t("actions.error.update"));
		}
	}

	async function runSelectedAction(action: BulkMessageAction, folderId?: string) {
		if (selectedIds.length === 0) return;
		if (action === "folder" && folderId) {
			setPendingBulkAction(true);
			try {
				await Promise.all(expandSelectedIds(selectedIds).map((id) => setConversationLabel(id, folderId, true)));
				setSelectedMessages([]);
			} finally {
				setPendingBulkAction(false);
			}
			return;
		}
		if (action === "delete") {
			const ids = expandSelectedIds(selectedIds);
			if (!await confirmDestructive(getPermanentDeleteConfirmText(ids.length, t))) return;
		}

		setPendingBulkAction(true);
		const previousReadStates = new Map(messages
			.filter((message) => selectedIdSet.has(message.id))
			.map((message) => [message.id, { read: message.read, threadUnread: message.threadUnread }]));
		const previousSelectedRead = new Map(selectedMessages.map((message) => [message.id, message.read]));
		const readValue = action === "read" ? true : action === "unread" ? false : null;
		const countsDelta = readValue === null
			? null
			: messages
				.filter((message) => selectedIdSet.has(message.id))
				.reduce<UnreadDeltas | null>((total, message) => mergeUnreadDeltas(total, unreadDeltas(
					{ folder: config.folder, folderId: config.folderId, mode: getPromotionMode(message), category: message.category },
					getUnreadFlipCount(message, readValue) * (readValue ? -1 : 1),
				)), null);
		if (readValue !== null) {
			updateMessages((current) => current.map((message) =>
				selectedIdSet.has(message.id)
					? { ...message, read: readValue, ...(message.threadMessageIds ? { threadUnread: readValue ? 0 : message.threadMessageIds.length } : {}) }
					: message,
			));
			setSelectedMessages((current) => current.map((message) => ({ ...message, read: readValue })));
			if (countsDelta) dispatchMessageCountsDelta(countsDelta);
		}
		try {
			await runBulkMessageAction(expandSelectedIds(selectedIds), action, true, folderId);
			setSelectedMessages([]);
		} catch (error) {
			if (readValue !== null) {
				// Roll back only the fields this action optimistically changed, and only
				// on the rows it touched; another action must not be clobbered.
				updateMessages((current) => current.map((message) => {
					const previous = previousReadStates.get(message.id);
					if (!previous) return message;
					return {
						...message,
						read: previous.read,
						...(message.threadMessageIds ? { threadUnread: previous.threadUnread } : {}),
					};
				}));
				setSelectedMessages((current) => current.map((message) => {
					const previous = previousSelectedRead.get(message.id);
					return previous === undefined ? message : { ...message, read: previous };
				}));
				if (countsDelta) dispatchMessageCountsDelta(negateUnreadDeltas(countsDelta)!);
			}
			throw error;
		} finally {
			setPendingBulkAction(false);
		}
	}

	const refreshButton = (
		<MessageListRefreshButton
			disabled={mailboxesLoading}
			onError={() => setActionError(t("list.refreshFailed"))}
		/>
	);

	const handleRowContextMenu = useCallback(
		(event: MouseEvent, message: Message, href: string, senderLabel: string) => {
			event.preventDefault();
			const bulkMode = selectedIdSet.has(message.id) && selectedIds.length > 1;
			setContextMenu({
				x: event.clientX,
				y: event.clientY,
				message,
				href,
				senderLabel,
				bulkMode,
				selectedCount: selectedIds.length,
				hasUnreadSelection,
				promotionTarget: canMovePromotions(message) ? moveTargetFor(message.category) : undefined,
			});
		},
		[canMovePromotions, hasUnreadSelection, selectedIdSet, selectedIds.length],
	);

	const handleStarToggled = useCallback(
		(messageId: string, starred: boolean) => {
			updateMessages((current) => current.map((item) => (item.id === messageId ? { ...item, starred } : item)));
		},
		[updateMessages],
	);

	const handlePromotionMoveFromMenu = useCallback((message: Message, target: "promotions" | "inbox") => {
		void moveMessagesToCategory({
			messageIds: getRowMessageIds(message),
			target,
			mailboxId: message.mailboxId,
			senderAddress: message.senderAddress,
		});
	}, []);

	const handleSearchSender = useCallback(
		(senderEmail: string) => {
			setQuery(`from:${senderEmail}`);
		},
		[setQuery],
	);

	const renderRow = (message: Message) => (
		<MessageListRow
			key={message.id}
			message={message}
			config={config}
			hrefPrefix={resolvedHrefPrefix}
			selected={selectedIdSet.has(message.id)}
			anySelected={selectedIds.length > 0}
			active={message.id === selectedMessageId}
			opening={message.id === visibleOpeningMessageId}
			onOpening={markMessageOpening}
			compact={compact || isMobile}
			density={listDensity}
			showSenderAvatar={showSenderAvatars}
			currentAccountName={currentAccountName}
			onSelectedChange={updateSelectedMessage}
			onMessageAction={handleMessageAction}
			onContextMenu={handleRowContextMenu}
			onSnoozeChange={handleSnoozeChange}
			showCompactRowActions={compactRowActions}
			dragMessageIds={selectedIdSet.has(message.id) ? selectedDragIds : undefined}
			todayKey={todayKey}
			promotionMode={getPromotionMode(message)}
			canMovePromotions={canMovePromotions(message)}
			mailboxBadge={mailboxBadgeMap && message.mailboxId ? mailboxBadgeMap.get(message.mailboxId) ?? null : null}
		/>
	);

	const showPromotionsTab = (config.folder === "inbox" || config.folder === "promotions")
		&& !config.folderId
		&& !config.labelId
		&& hasActivePromotions(counts.promotionModes);
	const promotionsUnread = counts.folders.promotions?.unread ?? 0;
	const primaryTabActive = config.folder !== "promotions" && !hasAnyQuickFilter;
	const promotionsTabActive = config.folder === "promotions" && !hasAnyQuickFilter;
	const pageStart = total > 0 ? offset + 1 : 0;
	const pageEnd = total > 0 ? Math.min(offset + messages.length, total) : 0;

	return (
		<div className="flex h-full min-h-0 flex-col">
			<div className={`flex h-12 shrink-0 items-center justify-between border-b border-line-subtle bg-surface ${compact ? "px-4" : "px-4.5 md:px-6"}`}>
				{selectedMessageId ? <h2 className="sr-only">{title}</h2> : <h1 className="sr-only">{title}</h1>}
				<div className="flex min-w-0 flex-1 items-center gap-1.5">
					<div ref={selectMenuRef} className="relative flex shrink-0 items-center">
						<Tooltip label={t("list.selectAll")}>
							<Checkbox
								checked={allVisibleSelected}
								disabled={messages.length === 0}
								onChange={(event) => toggleAllVisible(event.target.checked)}
								className="h-4 w-4 shrink-0 rounded border-neutral-300"
								aria-label={t("list.selectAll")}
							/>
						</Tooltip>
						<button
							type="button"
							disabled={messages.length === 0}
							aria-label={t("list.selectOptions")}
							aria-expanded={selectMenuOpen}
							aria-haspopup="menu"
							onClick={() => setSelectMenuOpen((open) => !open)}
							className="ml-0.5 flex h-6 w-5 items-center justify-center rounded text-fg-muted transition-colors hover:bg-surface-muted hover:text-fg disabled:pointer-events-none disabled:opacity-40"
						>
							<ChevronDown size={12} aria-hidden="true" />
						</button>
						{selectMenuOpen && (
							<div
								role="menu"
								aria-label={t("list.selectOptions")}
								className="absolute left-0 top-full z-40 mt-1.5 w-40 rounded-xl border border-line bg-surface p-1 shadow-lg"
							>
								{([
									["all", "list.selectPreset.all"],
									["none", "list.selectPreset.none"],
									["read", "list.selectPreset.read"],
									["unread", "list.selectPreset.unread"],
									["starred", "list.selectPreset.starred"],
								] as const).map(([preset, labelKey]) => (
									<button
										key={preset}
										type="button"
										role="menuitem"
										onClick={() => selectByPreset(preset)}
										className="flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-fg-body transition-colors hover:bg-surface-muted hover:text-fg"
									>
										{t(labelKey)}
									</button>
								))}
							</div>
						)}
					</div>
					{selectedIds.length > 0 && !compact ? (
						<BulkMessageToolbar
							selectedCount={selectedIds.length}
							hasUnreadSelection={hasUnreadSelection}
							onAction={runSelectedActionReportingErrors}
							onClearSelection={() => setSelectedMessages([])}
							pending={pendingBulkAction}
							folder={config.folderId ? undefined : config.folder}
						/>
					) : (
						(compact || isMobile) && (
							<p aria-hidden="true" className="min-w-0 truncate pl-1 font-semibold text-fg">{title}</p>
						)
					)}
					{refreshButton}
					{showMarkAllRead && (
						<Tooltip label={t("list.markAllRead")}>
							<Button
								type="button"
								variant="round"
								size="round"
								aria-label={t("list.markAllRead")}
								disabled={markingAllRead}
								onClick={() => void markAllRead()}
							>
								<CheckCheck className="h-4 w-4" />
							</Button>
						</Tooltip>
					)}
				</div>
				{(selectedIds.length === 0 || compact) && (
					<div className="flex shrink-0 items-center gap-1 pl-2 text-fg-muted">
						{!(isLoading && messageTotal === 0) && (
							<span className="whitespace-nowrap px-1 text-xs tabular-nums text-fg-muted">
								{!lazy && total > 0
									? t("list.pageRange", { start: pageStart, end: pageEnd, total })
									: messageTotal === 1
										? t("list.totalOne")
										: t("list.total", { total: messageTotal })}
							</span>
						)}
						{!lazy && (
							<>
								<Tooltip label={t("list.previousPage")}>
									<Button
										variant="round"
										size="round"
										disabled={offset === 0 || isLoading}
										onClick={() => setOffset(Math.max(offset - limit, 0))}
										aria-label={t("list.previousPage")}
									>
										<ChevronLeft size={18} />
									</Button>
								</Tooltip>
								<Tooltip label={t("list.nextPage")}>
									<Button
										variant="round"
										size="round"
										disabled={offset + messages.length >= total || isLoading}
										onClick={() => setOffset(offset + limit)}
										aria-label={t("list.nextPage")}
									>
										<ChevronRight size={18} />
									</Button>
								</Tooltip>
							</>
						)}
						{permanentDeleteFolder && (
							<Tooltip label={getEmptyFolderLabel(permanentDeleteFolder, t)}>
								<Button
									type="button"
									variant="round"
									size="round"
									aria-label={getEmptyFolderLabel(permanentDeleteFolder, t)}
									disabled={emptyingFolder || isLoading || total === 0}
									onClick={() => void emptyFolder()}
									className={clsx("gap-1.5 font-medium text-red-600 hover:text-red-700", !compact && "md:w-auto md:px-3")}
								>
									<Trash2 className="h-4 w-4" />
									{!compact && <span className="max-md:hidden">{emptyingFolder ? t("list.emptying") : getEmptyFolderLabel(permanentDeleteFolder, t)}</span>}
								</Button>
							</Tooltip>
						)}
						{!compact && headerIcons.map((Icon, index) => (
							<Icon key={index} className="h-4 w-4" />
						))}
					</div>
				)}
			</div>

			{quickFiltersVisible && (
				<div
					role="tablist"
					aria-label={t("list.showUnreadOnly")}
					className="@container flex shrink-0 items-stretch overflow-x-auto border-b border-line-subtle bg-surface px-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:px-3"
				>
					<Tooltip label={t("list.tabs.primary")}>
						<button
							type="button"
							role="tab"
							aria-selected={primaryTabActive}
							aria-label={t("list.tabs.primary")}
							onClick={activatePrimaryTab}
							className={clsx(
								"relative flex min-w-0 items-center transition-colors duration-150 hover:bg-surface-subtle @[520px]:flex-1 @[520px]:max-w-[220px] @[520px]:justify-start @[520px]:gap-2.5 @[520px]:px-4 @[520px]:py-3 @[520px]:text-[13.5px]",
								primaryTabActive
									? "shrink-0 gap-1.5 px-3 py-2.5 text-xs font-semibold text-accent-strong"
									: "flex-1 justify-center gap-1 px-2 py-2.5 text-xs font-medium text-fg-secondary hover:text-fg",
							)}
						>
							<Inbox size={15} aria-hidden="true" className="shrink-0" />
							<span className={clsx("truncate", !primaryTabActive && "hidden @[520px]:inline")}>{t("list.tabs.primary")}</span>
							{primaryTabActive && <span aria-hidden="true" className="absolute inset-x-2.5 bottom-0 h-[3px] rounded-t-full bg-primary @[520px]:inset-x-3" />}
						</button>
					</Tooltip>
					{showPromotionsTab && (
						<Tooltip label={t("navigation.promotions")}>
							<button
								type="button"
								role="tab"
								aria-selected={promotionsTabActive}
								aria-label={t("navigation.promotions")}
								onClick={() => router.push(withAccountPrefix("/promotions", accountIndex))}
								className={clsx(
									"relative flex min-w-0 items-center transition-colors duration-150 hover:bg-surface-subtle @[520px]:flex-1 @[520px]:max-w-[220px] @[520px]:justify-start @[520px]:gap-2.5 @[520px]:px-4 @[520px]:py-3 @[520px]:text-[13.5px]",
									promotionsTabActive
										? "shrink-0 gap-1.5 px-3 py-2.5 text-xs font-semibold text-accent-strong"
										: "flex-1 justify-center gap-1 px-2 py-2.5 text-xs font-medium text-fg-secondary hover:text-fg",
								)}
							>
								<Tag size={15} aria-hidden="true" className="shrink-0" />
								<span className={clsx("truncate", !promotionsTabActive && "hidden @[520px]:inline")}>{t("navigation.promotions")}</span>
								{promotionsUnread > 0 && (
									<span className="shrink-0 rounded-full bg-accent-surface px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-accent-strong">
										{promotionsUnread}
									</span>
								)}
								{promotionsTabActive && <span aria-hidden="true" className="absolute inset-x-2.5 bottom-0 h-[3px] rounded-t-full bg-primary @[520px]:inset-x-3" />}
							</button>
						</Tooltip>
					)}
					{showUnreadChip && (
						<Tooltip label={t("list.unread")}>
							<button
								type="button"
								role="tab"
								aria-selected={isUnreadQuickActive}
								aria-label={t("list.unread")}
								onClick={activateUnreadTab}
								className={clsx(
									"relative flex min-w-0 items-center transition-colors duration-150 hover:bg-surface-subtle @[520px]:flex-1 @[520px]:max-w-[220px] @[520px]:justify-start @[520px]:gap-2.5 @[520px]:px-4 @[520px]:py-3 @[520px]:text-[13.5px]",
									isUnreadQuickActive
										? "shrink-0 gap-1.5 px-3 py-2.5 text-xs font-semibold text-accent-strong"
										: "flex-1 justify-center gap-1 px-2 py-2.5 text-xs font-medium text-fg-secondary hover:text-fg",
								)}
							>
								<Mail size={15} aria-hidden="true" className="shrink-0" />
								<span className={clsx("truncate", !isUnreadQuickActive && "hidden @[520px]:inline")}>{t("list.unread")}</span>
								{titleUnread > 0 && (
									<span className="shrink-0 rounded-full bg-accent-surface px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-accent-strong">
										{titleUnread}
									</span>
								)}
								{isUnreadQuickActive && <span aria-hidden="true" className="absolute inset-x-2.5 bottom-0 h-[3px] rounded-t-full bg-primary @[520px]:inset-x-3" />}
							</button>
						</Tooltip>
					)}
					<Tooltip label={t("search.filters.hasAttachment")}>
						<button
							type="button"
							role="tab"
							aria-selected={isAttachmentQuickActive}
							aria-label={t("search.filters.hasAttachment")}
							onClick={activateAttachmentTab}
							className={clsx(
								"relative flex min-w-0 items-center transition-colors duration-150 hover:bg-surface-subtle @[520px]:flex-1 @[520px]:max-w-[220px] @[520px]:justify-start @[520px]:gap-2.5 @[520px]:px-4 @[520px]:py-3 @[520px]:text-[13.5px]",
								isAttachmentQuickActive
									? "shrink-0 gap-1.5 px-3 py-2.5 text-xs font-semibold text-accent-strong"
									: "flex-1 justify-center gap-1 px-2 py-2.5 text-xs font-medium text-fg-secondary hover:text-fg",
							)}
						>
							<Paperclip size={15} aria-hidden="true" className="shrink-0" />
							<span className={clsx("truncate", !isAttachmentQuickActive && "hidden @[520px]:inline")}>{t("search.filters.hasAttachment")}</span>
							{isAttachmentQuickActive && <span aria-hidden="true" className="absolute inset-x-2.5 bottom-0 h-[3px] rounded-t-full bg-primary @[520px]:inset-x-3" />}
						</button>
					</Tooltip>
					{showStarredChip && (
						<Tooltip label={t("list.starred")}>
							<button
								type="button"
								role="tab"
								aria-selected={isStarredQuickActive}
								aria-label={t("list.starred")}
								onClick={activateStarredTab}
								className={clsx(
									"relative flex min-w-0 items-center transition-colors duration-150 hover:bg-surface-subtle @[520px]:flex-1 @[520px]:max-w-[220px] @[520px]:justify-start @[520px]:gap-2.5 @[520px]:px-4 @[520px]:py-3 @[520px]:text-[13.5px]",
									isStarredQuickActive
										? "shrink-0 gap-1.5 px-3 py-2.5 text-xs font-semibold text-accent-strong"
										: "flex-1 justify-center gap-1 px-2 py-2.5 text-xs font-medium text-fg-secondary hover:text-fg",
								)}
							>
								<Star size={15} weight={isStarredQuickActive ? "fill" : undefined} aria-hidden="true" className="shrink-0" />
								<span className={clsx("truncate", !isStarredQuickActive && "hidden @[520px]:inline")}>{t("list.starred")}</span>
								{isStarredQuickActive && <span aria-hidden="true" className="absolute inset-x-2.5 bottom-0 h-[3px] rounded-t-full bg-primary @[520px]:inset-x-3" />}
							</button>
						</Tooltip>
					)}
				</div>
			)}

			{actionError && (
				<p role="alert" className="shrink-0 border-b border-red-100 bg-red-50 px-6 py-2 text-sm font-medium text-red-700">
					{actionError}
				</p>
			)}

			<div ref={setScrollElement} className="min-h-0 flex-1 overflow-y-auto overscroll-contain scrollbar-gutter-stable">
				<div className="flex min-h-full flex-col">
					{config.folder === "inbox" && !config.folderId && !config.labelId && (lazy || offset === 0) && !mailboxesLoading && <DueFollowUps mailboxId={effectiveMailboxId} />}
					<div role="list" aria-label={title} className="divide-y divide-neutral-100">
						{lazy ? (
							<MessageListPages
								key={viewKey}
								query={{ folder: config.folder, mailboxId: effectiveMailboxId, folderId: config.folderId, filters: listFilters, enabled: !mailboxesLoading }}
								pageSize={pageSize}
								total={total}
								firstPage={firstPage}
								pages={pages}
								onPageData={setPageData}
								selectedIds={selectedIdSet}
								scrollElement={scrollElement}
								renderRow={renderRow}
							/>
						) : messages.map(renderRow)}
					</div>
					{isLoading && messages.length === 0 && <MessageListSkeleton compact={compact || isMobile} />}
					{!isLoading && messages.length === 0 && promotionsOff && (
						<p className="px-6 py-4 text-sm text-neutral-500">
							{t("folder.empty.promotionsOff")}{" "}
							<Link href="?settings=inbox" className="font-medium text-emerald-700 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600">
								{t("folder.empty.promotionsOffLink")}
							</Link>
						</p>
					)}
					{!isLoading && messages.length === 0 && !promotionsOff && (
						<p className="px-6 py-4 text-sm text-neutral-500">
							{hasActiveFilters ? t("list.noMatch") : config.emptyTextKey ? t(config.emptyTextKey) : config.emptyText}
						</p>
					)}
					<MailStorageMeter compact={compact || isMobile} />
				</div>
			</div>
			<MessageRowContextMenu
				state={contextMenu}
				config={config}
				onClose={() => setContextMenu(null)}
				onSingleAction={handleMessageAction}
				onBulkAction={runSelectedActionReportingErrors}
				onStarToggled={handleStarToggled}
				onSnoozeChange={handleSnoozeChange}
				onPromotionMove={handlePromotionMoveFromMenu}
				onSearchSender={handleSearchSender}
			/>
		</div>
	);
}
