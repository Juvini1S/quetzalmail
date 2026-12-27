"use client";

import {
	Archive,
	ArchiveRestore,
	CalendarClock,
	ChevronLeft,
	ChevronRight,
	Clock,
	FileText,
	Forward,
	Inbox,
	MailOpen,
	MailPlus,
	MoreVertical,
	Note,
	Reply,
	Send,
	ShieldAlert,
	ShieldCheck,
	Star,
	Trash2,
} from "@mailflare/plugin-sdk/host/components/icons";
import { useOptionalCompose } from "@mailflare/plugin-sdk/host/components/compose/compose-context";
import { useLanguage } from "@mailflare/plugin-sdk/host/components/language-provider";
import { useOptionalShortcuts } from "@mailflare/plugin-sdk/host/components/shortcuts";
import { Button } from "@mailflare/plugin-sdk/host/design-system";
import type { EmptyMessagePaneProps } from "@mailflare/plugin-sdk/host/components/messages/types";

function FolderEmblem({ folder }: { folder: EmptyMessagePaneProps["folder"] }) {
	switch (folder) {
		case "inbox":
			return <Inbox size={28} />;
		case "sent":
			return <Send size={28} />;
		case "scheduled":
			return <CalendarClock size={28} />;
		case "drafts":
			return <FileText size={28} />;
		case "starred":
			return <Star size={28} />;
		case "snoozed":
			return <Clock size={28} />;
		case "archived":
			return <Archive size={28} />;
		case "spam":
			return <ShieldAlert size={28} />;
		case "trash":
			return <Trash2 size={28} />;
		default:
			return <MailOpen size={28} />;
	}
}

/** The reader column before a message is opened: disabled reader bar over an editorial empty state. */
export function EmptyMessagePane({ folder }: EmptyMessagePaneProps) {
	const { t } = useLanguage();
	const compose = useOptionalCompose();
	const shortcuts = useOptionalShortcuts();
	const shortcutsEnabled = shortcuts?.shortcutsEnabled ?? false;
	const received = folder !== "sent" && folder !== "scheduled";
	const actions = [
		folder === "archived"
			? { label: t("common.unarchive"), Icon: ArchiveRestore }
			: { label: t("common.archive"), Icon: Archive },
		...(received ? [folder === "spam"
			? { label: t("common.notSpam"), Icon: ShieldCheck }
			: { label: t("common.reportSpam"), Icon: ShieldAlert }] : []),
		{ label: folder === "trash" || folder === "spam" ? t("common.deleteForever") : t("actions.moveToTrash"), Icon: Trash2 },
	];
	const secondary = [
		{ label: t("note.add"), Icon: Note },
		{ label: t("message.reply"), Icon: Reply },
		{ label: t("message.forward"), Icon: Forward },
		{ label: t("common.moreActions"), Icon: MoreVertical },
	];
	const renderButton = ({ label, Icon }: { label: string; Icon: typeof Archive }) => (
		<Button key={label} type="button" variant="round" size="round" aria-label={label} disabled>
			<Icon size={16} />
		</Button>
	);

	return (
		<>
			<div className="flex h-12 shrink-0 items-center gap-3 border-b border-transparent px-2 py-2">
				<div className="ml-4 flex min-w-0 flex-1 items-center gap-2 overflow-hidden text-fg-secondary">
					{actions.map(renderButton)}
					<span className="mx-2 h-5 w-px shrink-0 bg-line" aria-hidden="true" />
					{secondary.map(renderButton)}
				</div>
				<div className="flex shrink-0 items-center gap-2 text-fg-muted">
					{renderButton({ label: t("message.nav.newer"), Icon: ChevronLeft })}
					{renderButton({ label: t("message.nav.older"), Icon: ChevronRight })}
				</div>
			</div>
			<div className="flex min-h-0 flex-1 items-center justify-center px-6 py-8">
				<div className="flex max-w-sm flex-col items-center text-center">
					<div className="flex h-16 w-16 items-center justify-center rounded-3xl border border-line-subtle bg-accent-surface text-accent shadow-sm" aria-hidden="true">
						<FolderEmblem folder={folder} />
					</div>
					<p className="mt-5 text-base font-semibold text-fg">{t("message.noneSelected")}</p>
					<p className="mt-1.5 text-sm leading-relaxed text-fg-muted">{t("emptyReader.hint")}</p>
					{compose && (
						<Button
							type="button"
							variant="outline"
							size="sm"
							onClick={() => compose.openComposer()}
							className="mt-5 rounded-full px-4"
						>
							<MailPlus size={15} />
							{t("navigation.compose")}
						</Button>
					)}
					{shortcutsEnabled && (
						<div className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 border-t border-line-subtle pt-5 text-xs text-fg-muted">
							<span className="inline-flex items-center gap-1.5">
								<kbd className="rounded-md border border-line bg-surface-subtle px-1.5 py-0.5 font-mono text-xs font-medium text-fg-secondary">C</kbd>
								{t("navigation.compose")}
							</span>
							<span className="inline-flex items-center gap-1.5">
								<kbd className="rounded-md border border-line bg-surface-subtle px-1.5 py-0.5 font-mono text-xs font-medium text-fg-secondary">J / K</kbd>
								{t("emptyReader.navigate")}
							</span>
							<span className="inline-flex items-center gap-1.5">
								<kbd className="rounded-md border border-line bg-surface-subtle px-1.5 py-0.5 font-mono text-xs font-medium text-fg-secondary">E</kbd>
								{t("common.archive")}
							</span>
							<span className="inline-flex items-center gap-1.5">
								<kbd className="rounded-md border border-line bg-surface-subtle px-1.5 py-0.5 font-mono text-xs font-medium text-fg-secondary">Ctrl+K</kbd>
								{t("emptyReader.commands")}
							</span>
						</div>
					)}
				</div>
			</div>
		</>
	);
}
