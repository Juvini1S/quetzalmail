import { useSyncExternalStore } from "react";
import { ACCOUNT_PREFS_SYNC_EVENT, getAccountPreferenceKey, isMatchingAccountStorageEvent } from "@/lib/auth/account-path";
import type { TranslationKey } from "@/lib/i18n/types";

export type AccentColor = "emerald" | "blue" | "indigo" | "amber" | "rose" | "slate";

export const ACCENT_STORAGE_KEY = "quetzalmail-accent";
export const ACCENT_CHANGED_EVENT = "quetzalmail:accent-changed";

export const ACCENT_OPTIONS: ReadonlyArray<{
	value: AccentColor;
	swatch: string;
	labelKey: TranslationKey;
}> = [
	{ value: "emerald", swatch: "#059669", labelKey: "settings.accent.emerald" },
	{ value: "blue", swatch: "#2563eb", labelKey: "settings.accent.blue" },
	{ value: "indigo", swatch: "#4f46e5", labelKey: "settings.accent.indigo" },
	{ value: "amber", swatch: "#d97706", labelKey: "settings.accent.amber" },
	{ value: "rose", swatch: "#e11d48", labelKey: "settings.accent.rose" },
	{ value: "slate", swatch: "#475569", labelKey: "settings.accent.slate" },
];

export function isAccentColor(value: unknown): value is AccentColor {
	return (
		value === "emerald" ||
		value === "blue" ||
		value === "indigo" ||
		value === "amber" ||
		value === "rose" ||
		value === "slate"
	);
}

export function readAccentColor(): AccentColor {
	if (typeof window === "undefined") return "emerald";
	try {
		const saved = localStorage.getItem(getAccountPreferenceKey(ACCENT_STORAGE_KEY));
		return isAccentColor(saved) ? saved : "emerald";
	} catch {
		return "emerald";
	}
}

export function applyAccentColor(accent: AccentColor): void {
	if (typeof document === "undefined") return;
	if (accent === "emerald") {
		delete document.documentElement.dataset.accent;
	} else {
		document.documentElement.dataset.accent = accent;
	}
}

export function saveAccentColor(accent: AccentColor): void {
	try {
		const key = getAccountPreferenceKey(ACCENT_STORAGE_KEY);
		if (accent === "emerald") localStorage.removeItem(key);
		else localStorage.setItem(key, accent);
	} catch {
		// Private windows may block storage; accent still applies for this tab.
	}
	applyAccentColor(accent);
	if (typeof window !== "undefined") {
		window.dispatchEvent(new CustomEvent(ACCENT_CHANGED_EVENT, { detail: accent }));
	}
}

function subscribeAccent(onChange: () => void): () => void {
	const onStorage = (event: Event) => {
		if (isMatchingAccountStorageEvent(event, ACCENT_STORAGE_KEY)) onChange();
	};
	window.addEventListener(ACCENT_CHANGED_EVENT, onChange);
	window.addEventListener(ACCOUNT_PREFS_SYNC_EVENT, onChange);
	window.addEventListener("storage", onStorage);
	return () => {
		window.removeEventListener(ACCENT_CHANGED_EVENT, onChange);
		window.removeEventListener(ACCOUNT_PREFS_SYNC_EVENT, onChange);
		window.removeEventListener("storage", onStorage);
	};
}

function serverAccentSnapshot(): AccentColor {
	return "emerald";
}

export function useAccentColor(): [AccentColor, (next: AccentColor) => void] {
	const accent = useSyncExternalStore(subscribeAccent, readAccentColor, serverAccentSnapshot);
	return [accent, saveAccentColor];
}
