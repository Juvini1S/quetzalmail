"use client";

import { useEffect, useState } from "react";
import { Globe2, LogOut, ShieldCheck } from "@/components/icons";
import { useLanguage } from "@/components/language-provider";
import { Badge, Button, Skeleton, confirmDestructive } from "@/design-system";
import { authFetch } from "@/lib/auth/client";
import { formatUserDate } from "@/lib/time/utils";

type WebSessionItem = {
	id: string;
	createdAt: string;
	expiresAt: string;
	isCurrent: boolean;
};

/**
 * Settings > Security section listing active browser sessions for this account,
 * with individual revocation and a one-click "Sign out other sessions" action.
 */
export function WebSessionsSettings() {
	const { t } = useLanguage();
	const [items, setItems] = useState<WebSessionItem[] | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [busyId, setBusyId] = useState<string | "all" | null>(null);

	useEffect(() => {
		let active = true;
		void authFetch("/api/settings/sessions")
			.then(async (res) => {
				if (!res.ok) throw new Error(t("sessions.loadFailed"));
				const data = (await res.json()) as { sessions?: WebSessionItem[] };
				if (active) setItems(data.sessions ?? []);
			})
			.catch((err) => {
				if (active) setError(err instanceof Error ? err.message : t("sessions.loadFailed"));
			});
		return () => {
			active = false;
		};
	}, [t]);

	async function revokeOne(session: WebSessionItem) {
		if (!await confirmDestructive(t("sessions.revokeConfirm"))) return;
		setBusyId(session.id);
		setError(null);
		try {
			const res = await authFetch(`/api/settings/sessions/${encodeURIComponent(session.id)}`, {
				method: "DELETE",
			});
			if (!res.ok) throw new Error(t("sessions.revokeFailed"));
			setItems((list) => list?.filter((item) => item.id !== session.id) ?? null);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("sessions.revokeFailed"));
		} finally {
			setBusyId(null);
		}
	}

	async function revokeAllOthers() {
		if (!await confirmDestructive(t("sessions.revokeAllConfirm"))) return;
		setBusyId("all");
		setError(null);
		try {
			const res = await authFetch("/api/settings/sessions", { method: "DELETE" });
			if (!res.ok) throw new Error(t("sessions.revokeFailed"));
			setItems((list) => list?.filter((item) => item.isCurrent) ?? null);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("sessions.revokeFailed"));
		} finally {
			setBusyId(null);
		}
	}

	if (!items) {
		return error
			? <p className="text-sm text-danger">{error}</p>
			: <Skeleton className="h-16 w-full rounded-2xl" />;
	}

	const otherCount = items.filter((item) => !item.isCurrent).length;

	return (
		<div className="space-y-3">
			{error && <p role="alert" className="text-sm text-danger">{error}</p>}
			{otherCount > 0 && (
				<div className="flex justify-end">
					<Button
						type="button"
						variant="outline"
						size="sm"
						disabled={busyId !== null}
						onClick={() => void revokeAllOthers()}
					>
						<LogOut size={14} aria-hidden="true" />
						{t("sessions.signOutOthers", { count: otherCount })}
					</Button>
				</div>
			)}
			<ul className="divide-y divide-line-subtle border-y border-line-subtle">
				{items.map((session) => (
					<li key={session.id} className="flex flex-wrap items-center gap-3 py-3">
						<span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-muted text-fg-secondary" aria-hidden="true">
							{session.isCurrent ? <ShieldCheck size={18} className="text-accent-strong" /> : <Globe2 size={18} />}
						</span>
						<div className="min-w-0 flex-1">
							<p className="flex flex-wrap items-center gap-2 text-sm font-medium text-fg">
								<span>{session.isCurrent ? t("sessions.thisBrowser") : t("sessions.otherBrowser")}</span>
								{session.isCurrent && (
									<Badge variant="success" className="bg-accent-surface text-accent-strong">{t("sessions.currentBadge")}</Badge>
								)}
							</p>
							<p className="truncate text-xs text-fg-muted">
								{t("sessions.startedAt", { date: formatUserDate(session.createdAt, { dateStyle: "medium", timeStyle: "short" }) })} ·{" "}
								{t("sessions.expiresAt", { date: formatUserDate(session.expiresAt, { dateStyle: "medium" }) })}
							</p>
						</div>
						{!session.isCurrent && (
							<Button
								type="button"
								variant="outline"
								size="sm"
								disabled={busyId !== null}
								onClick={() => void revokeOne(session)}
							>
								{t("sessions.revoke")}
							</Button>
						)}
					</li>
				))}
			</ul>
		</div>
	);
}
