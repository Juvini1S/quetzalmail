"use client";

import { useCallback, useEffect, useState } from "react";
import { Server } from "@mailflare/plugin-sdk/host/components/icons";
import { useLanguage } from "@mailflare/plugin-sdk/host/components/language-provider";
import { useSelectedMailbox } from "@mailflare/plugin-sdk/host/components/mailbox-provider";
import { AUTH_SESSION_CHANGED_EVENT, authFetch } from "@mailflare/plugin-sdk/host/lib/auth/client";
import { formatDriveSize } from "@mailflare/plugin-sdk/host/lib/drive/utils";
import { cn } from "@mailflare/plugin-sdk/host/lib/utils";

type MailStorageUsage = {
	usedBytes: number;
	messageCount: number;
	limitBytes: number | null;
};

/** Discreet storage usage footer rendered at the bottom of the message list pane. */
export function MailStorageMeter({ compact = false }: { compact?: boolean }) {
	const { t } = useLanguage();
	const { selectedMailbox, allMailboxes = false, isLoading } = useSelectedMailbox();
	const [usage, setUsage] = useState<MailStorageUsage | null>(null);
	const effectiveMailboxId = allMailboxes ? undefined : selectedMailbox?.id;

	const load = useCallback(() => {
		if (isLoading) return;
		const url = effectiveMailboxId
			? `/api/messages/storage?mailboxId=${encodeURIComponent(effectiveMailboxId)}`
			: "/api/messages/storage";
		void authFetch(url, { redirectOnUnauthorized: false })
			.then(async (response) => {
				if (!response.ok) return;
				const data = (await response.json()) as Partial<MailStorageUsage>;
				if (typeof data.usedBytes === "number") {
					setUsage({
						usedBytes: data.usedBytes,
						messageCount: Number(data.messageCount ?? 0),
						limitBytes: typeof data.limitBytes === "number" ? data.limitBytes : null,
					});
				}
			})
			.catch(() => undefined);
	}, [effectiveMailboxId, isLoading]);

	useEffect(() => {
		if (isLoading) return;
		let timer: number | null = null;
		const scheduleLoad = () => {
			if (timer) window.clearTimeout(timer);
			timer = window.setTimeout(() => {
				timer = null;
				load();
			}, 400);
		};
		const onSessionChanged = () => {
			setUsage(null);
			scheduleLoad();
		};
		load();
		window.addEventListener("quetzalmail:messages-changed", scheduleLoad);
		window.addEventListener(AUTH_SESSION_CHANGED_EVENT, onSessionChanged);
		return () => {
			if (timer) window.clearTimeout(timer);
			window.removeEventListener("quetzalmail:messages-changed", scheduleLoad);
			window.removeEventListener(AUTH_SESSION_CHANGED_EVENT, onSessionChanged);
		};
	}, [isLoading, load]);

	if (!usage) return null;

	const percent = usage.limitBytes ? Math.min(100, Math.round((usage.usedBytes / usage.limitBytes) * 100)) : 0;

	return (
		<footer
			aria-label={t("drive.storageBar")}
			className={cn(
				"mt-auto shrink-0 border-t border-line-subtle py-3 text-xs text-fg-muted",
				compact ? "px-4" : "px-4.5 md:px-6",
			)}
		>
			{usage.limitBytes ? (
				<div className="flex flex-wrap items-center justify-between gap-3">
					<div className="flex min-w-0 max-w-xs flex-1 items-center gap-3">
						<div
							role="progressbar"
							aria-label={t("drive.storageBar")}
							aria-valuemin={0}
							aria-valuemax={100}
							aria-valuenow={percent}
							className="h-1.5 w-32 shrink-0 overflow-hidden rounded-full bg-surface-strong"
						>
							<div
								className={cn("h-full rounded-full transition-[width] duration-300", percent >= 90 ? "bg-danger" : "bg-primary")}
								style={{ width: `${Math.max(percent, usage.usedBytes > 0 ? 2 : 0)}%` }}
							/>
						</div>
						<span className="truncate tabular-nums">
							{t("mail.storage.of", {
								used: formatDriveSize(usage.usedBytes),
								total: formatDriveSize(usage.limitBytes),
							})}
						</span>
					</div>
				</div>
			) : (
				<div className="flex items-center gap-2">
					<Server size={13} className="shrink-0 text-fg-subtle" aria-hidden="true" />
					<span className="truncate tabular-nums">
						{t("mail.storage.used", { size: formatDriveSize(usage.usedBytes) })}
					</span>
				</div>
			)}
		</footer>
	);
}
