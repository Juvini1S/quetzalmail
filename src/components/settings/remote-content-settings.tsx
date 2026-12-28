"use client";

import { Radio, SettingRow, Skeleton, Switch } from "@/design-system";
import { useEffect, useState } from "react";
import { useLanguage } from "@/components/language-provider";
import { ACCOUNT_PREFS_SYNC_EVENT } from "@/lib/auth/account-path";
import {
	isLinkTrackingStripEnabled,
	LINK_TRACKING_CHANGED_EVENT,
	setLinkTrackingStripEnabled,
} from "@/lib/email/link-safety";
import {
	loadRemoteContentPolicy,
	updateRemoteContentMode,
	type RemoteContentMode,
} from "@/components/messages/use-remote-content-utils";

const OPTIONS = [
	{ mode: "ask", title: "settings.remoteContent.ask" },
	{ mode: "new_sender", title: "settings.remoteContent.newSender" },
	{ mode: "allow", title: "settings.remoteContent.allow" },
] as const;

export function RemoteContentSettings() {
	const { t } = useLanguage();
	const [mode, setMode] = useState<RemoteContentMode>("allow");
	const [loading, setLoading] = useState(true);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [stripTracking, setStripTracking] = useState(true);

	useEffect(() => {
		const refresh = () => setStripTracking(isLinkTrackingStripEnabled());
		refresh();
		window.addEventListener("storage", refresh);
		window.addEventListener(ACCOUNT_PREFS_SYNC_EVENT, refresh);
		window.addEventListener(LINK_TRACKING_CHANGED_EVENT, refresh);
		return () => {
			window.removeEventListener("storage", refresh);
			window.removeEventListener(ACCOUNT_PREFS_SYNC_EVENT, refresh);
			window.removeEventListener(LINK_TRACKING_CHANGED_EVENT, refresh);
		};
	}, []);

	useEffect(() => {
		let cancelled = false;
		loadRemoteContentPolicy()
			.then((policy) => { if (!cancelled) setMode(policy.mode); })
			.catch((loadError) => { if (!cancelled) setError(loadError instanceof Error ? loadError.message : t("settings.remoteContent.failed")); })
			.finally(() => { if (!cancelled) setLoading(false); });
		return () => { cancelled = true; };
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	const choose = (next: RemoteContentMode) => {
		const previous = mode;
		setMode(next);
		setSaving(true);
		setError(null);
		updateRemoteContentMode(next)
			.then(setMode)
			.catch((updateError) => {
				setMode(previous);
				setError(updateError instanceof Error ? updateError.message : t("settings.remoteContent.failed"));
			})
			.finally(() => setSaving(false));
	};

	return (
		<div className="space-y-4">
			<div role="radiogroup" aria-label={t("settingsPage.inbox.remoteContent")} className="divide-y divide-line-subtle border-y border-line-subtle">
				{OPTIONS.map((option) => (
					<label key={option.mode} className="flex cursor-pointer items-center justify-between gap-3 py-3">
						<span className="flex-1 text-sm font-medium text-fg">{t(option.title)}</span>
						{loading ? <Skeleton className="h-4 w-4 rounded-full" /> : <Radio
							name="remote-content-mode"
							checked={mode === option.mode}
							disabled={loading || saving}
							onChange={() => choose(option.mode)}
						/>}
					</label>
				))}
			</div>
			{error && <p role="alert" className="text-sm text-danger">{error}</p>}
			<SettingRow
				label={t("settings.linkTracking.label")}
				description={t("settings.linkTracking.description")}
			>
				<Switch
					checked={stripTracking}
					onCheckedChange={(next) => {
						setLinkTrackingStripEnabled(next);
						setStripTracking(next);
					}}
					aria-label={t("settings.linkTracking.label")}
				/>
			</SettingRow>
		</div>
	);
}
