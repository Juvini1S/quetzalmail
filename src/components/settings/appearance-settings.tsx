"use client";

import { ChoicePicker, Preview, SettingRow } from "@/design-system";
import { useSyncExternalStore } from "react";
import { useLanguage } from "@/components/language-provider";
import { useListDensity, type ListDensity } from "@/components/messages/use-list-density";
import type { TranslationKey } from "@/lib/i18n/types";
import {
	readThemePreference,
	saveThemePreference,
	THEME_CHANGED_EVENT,
	type ThemePreference,
} from "@/components/theme-utils";

const THEME_OPTIONS: { value: ThemePreference; labelKey: TranslationKey }[] = [
	{ value: "system", labelKey: "settings.theme.system" },
	{ value: "light", labelKey: "settings.theme.light" },
	{ value: "dark", labelKey: "settings.theme.dark" },
];

const DENSITY_OPTIONS: { value: ListDensity; labelKey: TranslationKey }[] = [
	{ value: "compact", labelKey: "settings.density.compact" },
	{ value: "default", labelKey: "settings.density.default" },
	{ value: "comfortable", labelKey: "settings.density.comfortable" },
];

function DensityPreview({ density }: { density: ListDensity }) {
	const rows = density === "compact" ? 6 : density === "comfortable" ? 3 : 4;
	const gap = density === "compact" ? "gap-1" : density === "comfortable" ? "gap-2.5" : "gap-1.5";
	const height = density === "compact" ? "h-1" : density === "comfortable" ? "h-1.5" : "h-1";
	return (
		<span className="flex h-full w-full bg-surface-muted p-2">
			<span className="flex flex-1 overflow-hidden rounded-sm bg-surface shadow-sm">
				<span className="w-3 shrink-0 bg-surface-subtle" />
				<span className={`flex flex-1 flex-col justify-center p-1.5 ${gap}`}>
					{Array.from({ length: rows }, (_, index) => (
						<span key={index} className="flex items-center gap-1">
							<span className={`shrink-0 rounded-full ${index === 0 ? "bg-primary" : "bg-surface-strong"} ${height} w-1.5`} />
							<span className={`flex-1 rounded-full ${index === 0 ? "bg-primary" : "bg-surface-strong"} ${height}`} />
						</span>
					))}
				</span>
			</span>
		</span>
	);
}

function subscribeThemePreference(onChange: () => void) {
	window.addEventListener(THEME_CHANGED_EVENT, onChange);
	return () => window.removeEventListener(THEME_CHANGED_EVENT, onChange);
}

const serverThemePreference = (): ThemePreference => "system";

export function AppearanceSettings() {
	const { t } = useLanguage();
	const preference = useSyncExternalStore(subscribeThemePreference, readThemePreference, serverThemePreference);
	const [density, setDensity] = useListDensity();

	return (
		<div className="divide-y divide-line-subtle">
			<SettingRow label={t("settings.theme.label")} description={t("settings.theme.description")} info={t("settings.theme.descriptionInfo")} wide>
				<ChoicePicker
					label={t("settings.theme.label")}
					value={preference}
					onChange={saveThemePreference}
					options={THEME_OPTIONS.map((option) => ({ value: option.value, label: t(option.labelKey), preview: <Preview tone={option.value} /> }))}
				/>
			</SettingRow>
			<SettingRow label={t("settings.density.label")} description={t("settings.density.description")} wide>
				<ChoicePicker
					label={t("settings.density.label")}
					value={density}
					onChange={setDensity}
					options={DENSITY_OPTIONS.map((option) => ({
						value: option.value,
						label: t(option.labelKey),
						preview: <DensityPreview density={option.value} />,
					}))}
				/>
			</SettingRow>
		</div>
	);
}
