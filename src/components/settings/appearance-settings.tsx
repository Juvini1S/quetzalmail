"use client";

import { ChoicePicker, Preview, Select, SettingRow, Switch } from "@/design-system";
import { Check } from "@/components/icons";
import { useSyncExternalStore } from "react";
import { useLanguage } from "@/components/language-provider";
import { useListDensity, type ListDensity } from "@/components/messages/use-list-density";
import { useReaderFontSize, type ReaderFontSize } from "@/components/messages/use-reader-font-size";
import { useShowSenderAvatars } from "@/components/messages/use-show-sender-avatars";
import { ACCENT_OPTIONS, useAccentColor } from "@/components/theme-accent-utils";
import type { TranslationKey } from "@/lib/i18n/types";
import { ACCOUNT_PREFS_SYNC_EVENT, isMatchingAccountStorageEvent } from "@/lib/auth/account-path";
import {
	DATE_ORDER_STORAGE_KEY,
	HOUR_STORAGE_KEY,
	readDateOrderPreference,
	readHourPreference,
	saveDateOrderPreference,
	saveHourPreference,
	TIME_FORMAT_CHANGED_EVENT,
	type DateOrderPreference,
	type HourPreference,
} from "@/lib/time/utils";
import {
	readThemePreference,
	saveThemePreference,
	THEME_CHANGED_EVENT,
	THEME_STORAGE_KEY,
	type ThemePreference,
} from "@/components/theme-utils";
import { cn } from "@/lib/utils";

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

const READER_FONT_OPTIONS: { value: ReaderFontSize; labelKey: TranslationKey; sampleClass: string }[] = [
	{ value: "small", labelKey: "settings.readerFont.small", sampleClass: "text-xs" },
	{ value: "normal", labelKey: "settings.readerFont.normal", sampleClass: "text-sm" },
	{ value: "large", labelKey: "settings.readerFont.large", sampleClass: "text-base" },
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
	const onStorage = (event: Event) => {
		if (isMatchingAccountStorageEvent(event, THEME_STORAGE_KEY)) onChange();
	};
	window.addEventListener(THEME_CHANGED_EVENT, onChange);
	window.addEventListener(ACCOUNT_PREFS_SYNC_EVENT, onChange);
	window.addEventListener("storage", onStorage);
	return () => {
		window.removeEventListener(THEME_CHANGED_EVENT, onChange);
		window.removeEventListener(ACCOUNT_PREFS_SYNC_EVENT, onChange);
		window.removeEventListener("storage", onStorage);
	};
}

const serverThemePreference = (): ThemePreference => "system";

function subscribeTimeFormat(baseKey: string) {
	return (onChange: () => void) => {
		const onStorage = (event: Event) => {
			if (isMatchingAccountStorageEvent(event, baseKey)) onChange();
		};
		window.addEventListener(TIME_FORMAT_CHANGED_EVENT, onChange);
		window.addEventListener(ACCOUNT_PREFS_SYNC_EVENT, onChange);
		window.addEventListener("storage", onStorage);
		return () => {
			window.removeEventListener(TIME_FORMAT_CHANGED_EVENT, onChange);
			window.removeEventListener(ACCOUNT_PREFS_SYNC_EVENT, onChange);
			window.removeEventListener("storage", onStorage);
		};
	};
}

const subscribeDateOrder = subscribeTimeFormat(DATE_ORDER_STORAGE_KEY);
const subscribeHourFormat = subscribeTimeFormat(HOUR_STORAGE_KEY);
const serverAuto = () => "auto" as const;

export function AppearanceSettings() {
	const { t } = useLanguage();
	const preference = useSyncExternalStore(subscribeThemePreference, readThemePreference, serverThemePreference);
	const dateOrder = useSyncExternalStore(subscribeDateOrder, readDateOrderPreference, serverAuto);
	const hourFormat = useSyncExternalStore(subscribeHourFormat, readHourPreference, serverAuto);
	const [accent, setAccent] = useAccentColor();
	const [density, setDensity] = useListDensity();
	const [readerFontSize, setReaderFontSize] = useReaderFontSize();
	const [showSenderAvatars, setShowSenderAvatars] = useShowSenderAvatars();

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
			<SettingRow label={t("settings.accent.label")} description={t("settings.accent.description")} wide>
				<div role="radiogroup" aria-label={t("settings.accent.label")} className="flex flex-wrap items-center gap-2">
					{ACCENT_OPTIONS.map((option) => {
						const active = accent === option.value;
						return (
							<button
								key={option.value}
								type="button"
								role="radio"
								aria-checked={active}
								onClick={() => setAccent(option.value)}
								className={cn(
									"inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2",
									active
										? "border-primary bg-accent-surface text-accent-strong"
										: "border-line bg-surface text-fg-secondary hover:bg-surface-muted hover:text-fg",
								)}
							>
								<span
									className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-on-fill shadow-xs"
									style={{ backgroundColor: option.swatch }}
									aria-hidden="true"
								>
									{active && <Check size={10} weight="bold" />}
								</span>
								<span>{t(option.labelKey)}</span>
							</button>
						);
					})}
				</div>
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
			<SettingRow label={t("settings.readerFont.label")} description={t("settings.readerFont.description")} wide>
				<div role="radiogroup" aria-label={t("settings.readerFont.label")} className="inline-flex flex-wrap items-center gap-2">
					{READER_FONT_OPTIONS.map((option) => {
						const active = readerFontSize === option.value;
						return (
							<button
								key={option.value}
								type="button"
								role="radio"
								aria-checked={active}
								onClick={() => setReaderFontSize(option.value)}
								className={cn(
									"inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2",
									active
										? "border-primary bg-accent-surface text-accent-strong"
										: "border-line bg-surface text-fg-secondary hover:bg-surface-muted hover:text-fg",
								)}
							>
								<span className={cn("font-semibold leading-none", option.sampleClass)} aria-hidden="true">Aa</span>
								<span className="text-xs">{t(option.labelKey)}</span>
							</button>
						);
					})}
				</div>
			</SettingRow>
			<SettingRow label={t("settings.senderAvatars.label")} description={t("settings.senderAvatars.description")}>
				<div className="flex md:justify-end">
					<Switch
						checked={showSenderAvatars}
						onCheckedChange={setShowSenderAvatars}
						aria-label={t("settings.senderAvatars.label")}
					/>
				</div>
			</SettingRow>
			<SettingRow label={t("settings.dateFormat.label")} htmlFor="appearance-date-format">
				<Select
					id="appearance-date-format"
					value={dateOrder}
					onChange={(event) => saveDateOrderPreference(event.target.value as DateOrderPreference)}
					className="text-sm"
				>
					<option value="auto">{t("settings.dateFormat.auto")}</option>
					<option value="dmy">31 Dec 2026</option>
					<option value="mdy">Dec 31, 2026</option>
					<option value="ymd">2026-12-31</option>
				</Select>
			</SettingRow>
			<SettingRow label={t("settings.timeFormat.label")} htmlFor="appearance-time-format">
				<Select
					id="appearance-time-format"
					value={hourFormat}
					onChange={(event) => saveHourPreference(event.target.value as HourPreference)}
					className="text-sm"
				>
					<option value="auto">{t("settings.timeFormat.auto")}</option>
					<option value="12h">{t("settings.timeFormat.12h")}</option>
					<option value="24h">{t("settings.timeFormat.24h")}</option>
				</Select>
			</SettingRow>
		</div>
	);
}
