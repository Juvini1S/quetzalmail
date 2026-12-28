"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import {
	Archive,
	ArchiveRestore,
	CalendarPlus2,
	Check,
	ChevronRight,
	Clock,
	ExternalLink,
	FolderInput,
	Forward,
	Inbox,
	Mail,
	MailOpen,
	Printer,
	Reply,
	ReplyAll,
	Search,
	ShieldAlert,
	ShieldCheck,
	Star,
	Tag,
	Trash2,
	Undo2,
} from "@mailflare/plugin-sdk/host/components/icons";
import { useBranding } from "@mailflare/plugin-sdk/host/components/branding-provider";
import { useLanguage } from "@mailflare/plugin-sdk/host/components/language-provider";
import { useOptionalCompose } from "@mailflare/plugin-sdk/host/components/compose/compose-context";
import { useSelectedMailbox } from "@mailflare/plugin-sdk/host/components/mailbox-provider";
import { useVisibleApps } from "@mailflare/plugin-sdk/host/plugins/use-visible-apps";
import { parseAccountIndexFromPath } from "@mailflare/plugin-sdk/host/lib/auth/account-path";
import { buildCalendarEventFromEmailHref } from "@mailflare/plugin-sdk/host/lib/calendar/event-from-email";
import {
	Button,
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
	Input,
	alertDialog,
	confirmDestructive,
	zLayer,
} from "@mailflare/plugin-sdk/host/design-system";
import { getEmailAddress } from "@mailflare/plugin-sdk/host/lib/email/address";
import { printMessage } from "@mailflare/plugin-sdk/host/lib/email/print-message";
import { fetchCachedMessageDetail } from "@mailflare/plugin-sdk/host/lib/messages/detail-cache";
import { formatUserDate, getUserTimeZone } from "@mailflare/plugin-sdk/host/lib/time/utils";
import {
	getReplyRecipients,
	getReplyThreading,
	prepareForwardDraft,
	prepareReplyDraft,
} from "@mailflare/plugin-sdk/host/components/message-actions/utils";
import { getMailboxAddress } from "@mailflare/plugin-sdk/host/components/messages/utils";
import { cn } from "@mailflare/plugin-sdk/host/lib/utils";
import type { BulkMessageAction } from "@mailflare/plugin-sdk/host/app/api/messages/bulk/types";
import type { Message } from "@mailflare/plugin-sdk/host/hooks/types";
import type { MessageFolderConfig, RowMessageAction } from "@mailflare/plugin-sdk/host/components/messages/types";
import { useMailboxFolders } from "./use-mailbox-folders";
import {
	getSnoozePresets,
	isMessageSnoozed,
	snoozeMessage,
	toggleMessageStar,
	unsnoozeMessage,
	type SnoozePreset,
} from "./message-list-row-actions-utils";
import { setConversationLabel } from "../../lib/labels/client";

export type RowContextMenuState = {
	x: number;
	y: number;
	message: Message;
	href: string;
	senderLabel: string;
	bulkMode: boolean;
	selectedCount: number;
	hasUnreadSelection: boolean;
	promotionTarget?: "promotions" | "inbox";
};

type MessageRowContextMenuProps = {
	state: RowContextMenuState | null;
	config: MessageFolderConfig;
	onClose: () => void;
	onSingleAction: (messageId: string, action: RowMessageAction) => Promise<void>;
	onBulkAction: (action: BulkMessageAction, folderId?: string) => Promise<void>;
	onStarToggled: (messageId: string, starred: boolean) => void;
	onSnoozeChange: (messageId: string, snoozed: boolean) => void;
	onPromotionMove: (message: Message, target: "promotions" | "inbox") => void;
	onSearchSender: (senderEmail: string) => void;
};

const VIEWPORT_PADDING = 8;

type SubmenuId = "move" | "label" | null;

function MenuItem({
	icon,
	children,
	onClick,
	destructive = false,
	disabled = false,
	trailing,
}: {
	icon: ReactNode;
	children: ReactNode;
	onClick: () => void;
	destructive?: boolean;
	disabled?: boolean;
	trailing?: ReactNode;
}) {
	return (
		<button
			type="button"
			role="menuitem"
			disabled={disabled}
			onClick={onClick}
			className={cn(
				"flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition-colors duration-200 outline-none focus-visible:bg-surface-muted disabled:cursor-not-allowed disabled:text-fg-subtle",
				destructive
					? "text-danger hover:bg-danger-tint focus-visible:bg-danger-tint"
					: "text-fg-body hover:bg-surface-muted",
			)}
		>
			<span className="flex h-4 w-4 shrink-0 items-center justify-center text-fg-secondary" aria-hidden="true">
				{icon}
			</span>
			<span className="min-w-0 flex-1 truncate">{children}</span>
			{trailing}
		</button>
	);
}

function MenuSeparator() {
	return <div role="separator" className="my-1 h-px bg-line-subtle" />;
}

export function MessageRowContextMenu({
	state,
	config,
	onClose,
	onSingleAction,
	onBulkAction,
	onStarToggled,
	onSnoozeChange,
	onPromotionMove,
	onSearchSender,
}: MessageRowContextMenuProps) {
	const { t } = useLanguage();
	const branding = useBranding();
	const router = useRouter();
	const pathname = usePathname();
	const visibleApps = useVisibleApps();
	const calendarEnabled = visibleApps === null || visibleApps.some((app) => app.id === "app-calendar");
	const compose = useOptionalCompose();
	const openPreparedDraft = compose?.openPreparedDraft;
	const { selectedMailbox, mailboxes } = useSelectedMailbox();
	const menuRef = useRef<HTMLDivElement>(null);
	const [openSubmenu, setOpenSubmenu] = useState<SubmenuId>(null);
	const [prevState, setPrevState] = useState(state);
	if (state !== prevState) {
		setPrevState(state);
		if (openSubmenu !== null) setOpenSubmenu(null);
	}
	const flipSubmenuLeft = typeof window !== "undefined" && state ? state.x + 480 > window.innerWidth : false;

	// Snooze dialog state lives outside the ephemeral menu so closing the menu keeps the dialog open.
	const [snoozeTargetId, setSnoozeTargetId] = useState<string | null>(null);
	const [snoozedUntil, setSnoozedUntil] = useState("");
	const [snoozePresets, setSnoozePresets] = useState<SnoozePreset[]>([]);
	const [snoozing, setSnoozing] = useState(false);
	const [snoozeError, setSnoozeError] = useState<string | null>(null);

	const activeMailboxId = state?.message.mailboxId ?? selectedMailbox?.id;
	const folders = useMailboxFolders(activeMailboxId);

	useLayoutEffect(() => {
		const menu = menuRef.current;
		if (!state || !menu) return;
		const width = menu.offsetWidth || 256;
		const height = menu.offsetHeight || 360;
		const maxLeft = Math.max(VIEWPORT_PADDING, window.innerWidth - width - VIEWPORT_PADDING);
		const maxTop = Math.max(VIEWPORT_PADDING, window.innerHeight - height - VIEWPORT_PADDING);
		const left = Math.min(Math.max(VIEWPORT_PADDING, state.x), maxLeft);
		const top = Math.min(Math.max(VIEWPORT_PADDING, state.y), maxTop);
		menu.style.left = `${left}px`;
		menu.style.top = `${top}px`;
		menu.style.visibility = "visible";
	}, [state]);

	useEffect(() => {
		if (!state) return;
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape") onClose();
		};
		const onPointerDown = (event: MouseEvent) => {
			if (menuRef.current?.contains(event.target as Node)) return;
			onClose();
		};
		const onScrollOrResize = () => onClose();
		window.addEventListener("keydown", onKeyDown);
		window.addEventListener("mousedown", onPointerDown, true);
		window.addEventListener("resize", onScrollOrResize);
		window.addEventListener("blur", onScrollOrResize);
		window.addEventListener("scroll", onScrollOrResize, true);
		return () => {
			window.removeEventListener("keydown", onKeyDown);
			window.removeEventListener("mousedown", onPointerDown, true);
			window.removeEventListener("resize", onScrollOrResize);
			window.removeEventListener("blur", onScrollOrResize);
			window.removeEventListener("scroll", onScrollOrResize, true);
		};
	}, [state, onClose]);

	const openSnoozeDialog = (messageId: string) => {
		const presets = getSnoozePresets();
		setSnoozePresets(presets);
		setSnoozedUntil(presets[0]?.value ?? "");
		setSnoozeError(null);
		setSnoozeTargetId(messageId);
		onClose();
	};

	async function handleSaveSnooze() {
		if (!snoozeTargetId || !snoozedUntil) return;
		setSnoozing(true);
		setSnoozeError(null);
		try {
			await snoozeMessage(snoozeTargetId, snoozedUntil);
			const id = snoozeTargetId;
			setSnoozeTargetId(null);
			onSnoozeChange(id, true);
		} catch (error) {
			setSnoozeError(error instanceof Error ? error.message : t("snooze.failed"));
		} finally {
			setSnoozing(false);
		}
	}

	async function handleQuickCompose(message: Message, mode: "reply" | "replyAll" | "forward") {
		onClose();
		if (!openPreparedDraft) return;
		const targetMailbox = mailboxes.find((mb) => mb.id === message.mailboxId) ?? selectedMailbox;
		const mailboxId = message.mailboxId ?? targetMailbox?.id;
		const ownAddress = getMailboxAddress(targetMailbox) ?? "";
		const ownAddresses = targetMailbox?.senderAddresses?.length
			? targetMailbox.senderAddresses
			: ownAddress
				? [ownAddress]
				: [];
		if (!mailboxId) return;

		try {
			const detail = await fetchCachedMessageDetail(message.id);
			const full = detail?.message ?? message;
			const bodyText = detail?.body?.textBody ?? full.snippet ?? "";
			const bodyHtml = detail?.body?.htmlBody ?? null;

			if (mode === "forward") {
				const prepared = prepareForwardDraft({
					mailboxId,
					ownAddress,
					message: {
						id: full.id,
						direction: full.direction,
						fromAddr: full.senderAddress ?? full.fromAddr,
						toAddr: full.toAddr,
						ccAddr: full.ccAddr ?? null,
						replyTo: full.replyTo ?? null,
						subject: full.subject ?? null,
						createdAt: full.createdAt,
						providerMessageId: full.providerMessageId ?? null,
						references: full.references ?? null,
						threadId: full.threadId ?? null,
					},
					bodyText,
					bodyHtml,
				});
				openPreparedDraft(prepared);
				return;
			}

			const replyable = {
				direction: full.direction,
				fromAddr: full.senderAddress ?? full.fromAddr,
				toAddr: full.toAddr,
				ccAddr: full.ccAddr ?? null,
				replyTo: full.replyTo ?? null,
				providerMessageId: full.providerMessageId ?? null,
				references: full.references ?? null,
				threadId: full.threadId ?? null,
			};
			const prepared = prepareReplyDraft({
				mailboxId,
				senderAddress: full.senderAddress ?? full.fromAddr,
				ownAddress,
				subject: full.subject ?? null,
				bodyText,
				bodyHtml,
				sentAt: full.createdAt,
				recipients: getReplyRecipients(replyable, ownAddresses, mode),
				threading: getReplyThreading(replyable),
			});
			openPreparedDraft(prepared);
		} catch {
			void alertDialog(mode === "forward" ? t("message.error.forward") : t("message.error.reply"));
		}
	}

	const snoozeDialog = snoozeTargetId ? (
		<Dialog open onOpenChange={(open) => { if (!open) setSnoozeTargetId(null); }}>
			<DialogContent className="max-w-sm">
				<DialogHeader>
					<DialogTitle>{t("snooze.title")}</DialogTitle>
					<DialogDescription>{t("snooze.description")}</DialogDescription>
				</DialogHeader>
				<div className="space-y-4">
					<div className="grid gap-2 sm:grid-cols-3">
						{snoozePresets.map((preset) => (
							<Button
								key={preset.labelKey}
								type="button"
								variant="outline"
								size="sm"
								aria-pressed={snoozedUntil === preset.value}
								onClick={() => setSnoozedUntil(preset.value)}
							>
								{t(preset.labelKey)}
							</Button>
						))}
					</div>
					<div className="space-y-1.5">
						<label htmlFor={`ctx-snooze-${snoozeTargetId}`} className="text-xs font-medium text-fg-secondary">
							{t("snooze.selectDateTime", { timeZone: getUserTimeZone() })}
						</label>
						<Input
							id={`ctx-snooze-${snoozeTargetId}`}
							type="datetime-local"
							value={snoozedUntil}
							onChange={(event) => setSnoozedUntil(event.target.value)}
						/>
					</div>
					{snoozeError && <p className="text-xs font-medium text-danger">{snoozeError}</p>}
					<div className="flex justify-end gap-2">
						<Button type="button" variant="outline" size="sm" onClick={() => setSnoozeTargetId(null)}>
							{t("common.cancel")}
						</Button>
						<Button type="button" size="sm" disabled={snoozing || !snoozedUntil} onClick={() => void handleSaveSnooze()}>
							{t("common.snooze")}
						</Button>
					</div>
				</div>
			</DialogContent>
		</Dialog>
	) : null;

	if (!state || typeof document === "undefined") {
		return snoozeDialog;
	}

	const { message, href, senderLabel, bulkMode, selectedCount, hasUnreadSelection, promotionTarget } = state;
	const folder = config.folder;
	const isDraft = folder === "drafts";
	const isInbound = message.direction === "inbound";
	const snoozed = isMessageSnoozed(message.snoozedUntil);
	const canReply = !bulkMode && !isDraft;
	const canMarkRead = !isDraft && folder !== "spam" && folder !== "trash";
	const nextReadAction = bulkMode
		? (hasUnreadSelection ? "read" : "unread")
		: (message.read && !(message.threadUnread ?? 0) ? "unread" : "read");
	const canStar = !bulkMode && !isDraft;
	const canSnooze = !bulkMode && (folder === "inbox" || folder === "snoozed") && !config.folderId && isInbound;
	const canReportSpam = !isDraft && folder !== "spam" && (bulkMode || isInbound);
	const canTrash = folder !== "trash" && folder !== "spam";
	const canDeleteForever = folder === "trash" || folder === "spam";
	const senderEmail = getEmailAddress(message.senderAddress ?? message.fromAddr).trim().toLowerCase();
	const currentLabelIds = new Set((message.labels ?? []).map((label) => label.id));

	const primaryMove = folder === "archived"
		? { action: "inbox" as const, label: t("common.unarchive"), icon: <ArchiveRestore className="h-4 w-4" /> }
		: folder === "spam"
			? { action: "inbox" as const, label: t("common.notSpam"), icon: <ShieldCheck className="h-4 w-4" /> }
			: folder === "trash"
				? { action: "inbox" as const, label: t("common.restore"), icon: <Undo2 className="h-4 w-4" /> }
				: { action: "archive" as const, label: t("common.archive"), icon: <Archive className="h-4 w-4" /> };

	const moveDestinations = [
		{ action: "inbox" as const, label: t("navigation.inbox"), icon: <Inbox className="h-4 w-4" />, hidden: folder === "inbox" || folder === "promotions" },
		{ action: "archive" as const, label: t("navigation.archived"), icon: <Archive className="h-4 w-4" />, hidden: folder === "archived" },
		{ action: "spam" as const, label: t("navigation.spam"), icon: <ShieldAlert className="h-4 w-4" />, hidden: folder === "spam" },
		{ action: "trash" as const, label: t("navigation.trash"), icon: <Trash2 className="h-4 w-4" />, hidden: folder === "trash" },
	].filter((item) => !item.hidden);

	const runAction = (action: RowMessageAction) => {
		onClose();
		if (bulkMode) {
			void onBulkAction(action as BulkMessageAction);
			return;
		}
		if (action === "delete") {
			const count = message.threadMessageIds?.length ?? 1;
			void confirmDestructive(t("delete.confirm", { count })).then((confirmed) => {
				if (confirmed) void onSingleAction(message.id, "delete").catch(() => undefined);
			});
			return;
		}
		void onSingleAction(message.id, action).catch(() => undefined);
	};

	const runToggleStar = () => {
		onClose();
		const nextStarred = !message.starred;
		void toggleMessageStar(message.id, nextStarred)
			.then((result) => onStarToggled(message.id, result.starred))
			.catch(() => void alertDialog(t("message.error.star")));
	};

	const runToggleLabel = (labelId: string, currentlyApplied: boolean) => {
		onClose();
		if (bulkMode) {
			void onBulkAction("folder", labelId);
			return;
		}
		void setConversationLabel(message.id, labelId, !currentlyApplied).catch(() => undefined);
	};

	const submenuPositionClass = flipSubmenuLeft ? "right-full mr-1" : "left-full ml-1";

	return (
		<>
			{createPortal(
				<div
					ref={menuRef}
					role="menu"
					aria-label={t("toolbar.messageActions")}
					onContextMenu={(event) => event.preventDefault()}
					style={{
						left: state.x,
						top: state.y,
						visibility: "hidden",
					}}
					className={cn(
						zLayer.menuRaised,
						"fixed w-64 rounded-xl border border-line bg-surface p-1.5 text-sm shadow-xl",
					)}
				>
					{bulkMode && (
						<div className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-fg-muted">
							{t("common.selectedCount", { count: selectedCount })}
						</div>
					)}

					{canReply && (
						<>
							<MenuItem icon={<Reply className="h-4 w-4" />} onClick={() => void handleQuickCompose(message, "reply")}>
								{t("message.reply")}
							</MenuItem>
							<MenuItem icon={<ReplyAll className="h-4 w-4" />} onClick={() => void handleQuickCompose(message, "replyAll")}>
								{t("message.replyAll")}
							</MenuItem>
							<MenuItem icon={<Forward className="h-4 w-4" />} onClick={() => void handleQuickCompose(message, "forward")}>
								{t("message.forward")}
							</MenuItem>
							<MenuSeparator />
						</>
					)}

					{!isDraft && (
						<MenuItem icon={primaryMove.icon} onClick={() => runAction(primaryMove.action)}>
							{primaryMove.label}
						</MenuItem>
					)}

					{canTrash && (
						<MenuItem icon={<Trash2 className="h-4 w-4" />} destructive onClick={() => runAction("trash")}>
							{t("common.delete")}
						</MenuItem>
					)}

					{canDeleteForever && (
						<MenuItem icon={<Trash2 className="h-4 w-4" />} destructive onClick={() => runAction("delete")}>
							{t("common.deleteForever")}
						</MenuItem>
					)}

					{canMarkRead && (
						<MenuItem
							icon={nextReadAction === "read" ? <MailOpen className="h-4 w-4" /> : <Mail className="h-4 w-4" />}
							onClick={() => runAction(nextReadAction)}
						>
							{nextReadAction === "read" ? t("common.markRead") : t("common.markUnread")}
						</MenuItem>
					)}

					{canStar && (
						<MenuItem
							icon={<Star weight={message.starred ? "fill" : undefined} className="h-4 w-4" />}
							onClick={runToggleStar}
						>
							{message.starred ? t("contextMenu.removeStar") : t("message.star")}
						</MenuItem>
					)}

					{canSnooze && (
						<MenuItem
							icon={<Clock className="h-4 w-4" />}
							onClick={() => {
								if (snoozed) {
									onClose();
									void unsnoozeMessage(message.id).then(() => onSnoozeChange(message.id, false)).catch(() => undefined);
									return;
								}
								openSnoozeDialog(message.id);
							}}
						>
							{snoozed ? t("common.unsnooze") : t("common.snooze")}
						</MenuItem>
					)}

					{!isDraft && (
						<>
							<MenuSeparator />

							{/* Move to submenu */}
							<div
								className="relative"
								onMouseEnter={() => setOpenSubmenu("move")}
								onMouseLeave={() => setOpenSubmenu((current) => (current === "move" ? null : current))}
							>
								<MenuItem
									icon={<FolderInput className="h-4 w-4" />}
									onClick={() => setOpenSubmenu((current) => (current === "move" ? null : "move"))}
									trailing={<ChevronRight className="h-3.5 w-3.5 shrink-0 text-fg-muted rtl:rotate-180" aria-hidden="true" />}
								>
									{t("common.moveTo")}
								</MenuItem>
								{openSubmenu === "move" && (
									<div
										role="menu"
										className={cn(
											zLayer.menuRaised,
											submenuPositionClass,
											"absolute top-0 max-h-72 w-52 overflow-y-auto rounded-xl border border-line bg-surface p-1.5 shadow-xl",
										)}
									>
										{moveDestinations.map((dest) => (
											<MenuItem key={dest.action} icon={dest.icon} onClick={() => runAction(dest.action)}>
												{dest.label}
											</MenuItem>
										))}
										{!bulkMode && promotionTarget && (
											<MenuItem
												icon={promotionTarget === "inbox" ? <Inbox className="h-4 w-4" /> : <Tag className="h-4 w-4" />}
												onClick={() => {
													onClose();
													onPromotionMove(message, promotionTarget);
												}}
											>
												{promotionTarget === "inbox" ? t("promotions.move.toInbox") : t("promotions.move.toPromotions")}
											</MenuItem>
										)}
										{folders.length > 0 && (
											<>
												<MenuSeparator />
												{folders.map((item) => (
													<MenuItem
														key={item.id}
														icon={<Tag className="h-4 w-4" style={{ color: item.color }} />}
														onClick={() => runToggleLabel(item.id, false)}
													>
														{item.name}
													</MenuItem>
												))}
											</>
										)}
									</div>
								)}
							</div>

							{/* Label as submenu */}
							<div
								className="relative"
								onMouseEnter={() => setOpenSubmenu("label")}
								onMouseLeave={() => setOpenSubmenu((current) => (current === "label" ? null : current))}
							>
								<MenuItem
									icon={<Tag className="h-4 w-4" />}
									onClick={() => setOpenSubmenu((current) => (current === "label" ? null : "label"))}
									trailing={<ChevronRight className="h-3.5 w-3.5 shrink-0 text-fg-muted rtl:rotate-180" aria-hidden="true" />}
								>
									{t("contextMenu.labelAs")}
								</MenuItem>
								{openSubmenu === "label" && (
									<div
										role="menu"
										className={cn(
											zLayer.menuRaised,
											submenuPositionClass,
											"absolute top-0 max-h-72 w-52 overflow-y-auto rounded-xl border border-line bg-surface p-1.5 shadow-xl",
										)}
									>
										{folders.length === 0 ? (
											<p className="px-3 py-2 text-xs text-fg-muted">{t("contextMenu.noLabels")}</p>
										) : (
											folders.map((item) => {
												const applied = !bulkMode && currentLabelIds.has(item.id);
												return (
													<MenuItem
														key={item.id}
														icon={<Tag className="h-4 w-4" style={{ color: item.color }} />}
														trailing={applied ? <Check className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" /> : undefined}
														onClick={() => runToggleLabel(item.id, applied)}
													>
														{item.name}
													</MenuItem>
												);
											})
										)}
									</div>
								)}
							</div>

							{canReportSpam && (
								<MenuItem icon={<ShieldAlert className="h-4 w-4" />} onClick={() => runAction("spam")}>
									{t("common.reportSpam")}
								</MenuItem>
							)}
						</>
					)}

					{!bulkMode && (
						<>
							<MenuSeparator />
							{senderEmail && (
								<MenuItem
									icon={<Search className="h-4 w-4" />}
									onClick={() => {
										onClose();
										onSearchSender(senderEmail);
									}}
								>
									{t("contextMenu.searchFrom", { sender: senderLabel || senderEmail })}
								</MenuItem>
							)}
							{!isDraft && calendarEnabled && (
								<MenuItem
									icon={<CalendarPlus2 className="h-4 w-4" />}
									onClick={() => {
										onClose();
										router.push(buildCalendarEventFromEmailHref({
											subject: message.subject,
											senderAddress: message.senderAddress ?? message.fromAddr,
											snippet: message.snippet ?? null,
											accountIndex: parseAccountIndexFromPath(pathname),
										}));
									}}
								>
									{t("message.createEvent")}
								</MenuItem>
							)}
							<MenuItem
								icon={<Printer className="h-4 w-4" />}
								onClick={() => {
									onClose();
									void fetchCachedMessageDetail(message.id, true)
										.then((detail) => {
											const full = detail?.message ?? message;
											const attachments = detail?.attachments ?? [];
											printMessage({
												appName: branding.appName,
												subject: full.subject,
												from: full.fromAddr,
												to: full.toAddr ?? null,
												cc: full.ccAddr ?? null,
												date: full.createdAt ? formatUserDate(full.createdAt, { month: "short", day: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : null,
												bodyHtml: detail?.body?.htmlBody ?? null,
												bodyText: detail?.body?.textBody ?? null,
												attachments: attachments.map((item) => ({ filename: item.filename, size: item.size })),
												labels: {
													from: t("compose.from"),
													to: t("compose.to"),
													cc: t("message.cc"),
													date: t("message.date"),
													attachments: t("message.attachments", { count: attachments.length }),
													noSubject: t("list.noSubject"),
												},
											});
										})
										.catch(() => {});
								}}
							>
								{t("message.print")}
							</MenuItem>
							<MenuItem
								icon={<ExternalLink className="h-4 w-4" />}
								onClick={() => {
									onClose();
									window.open(href, "_blank", "noopener,noreferrer");
								}}
							>
								{t("contextMenu.openInNewTab")}
							</MenuItem>
						</>
					)}
				</div>,
				document.body,
			)}
			{snoozeDialog}
		</>
	);
}
