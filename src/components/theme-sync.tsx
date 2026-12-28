"use client";

import { useEffect } from "react";
import { ACCOUNT_PREFS_SYNC_EVENT, isMatchingAccountStorageEvent } from "@/lib/auth/account-path";
import { applyTheme, readThemePreference, THEME_CHANGED_EVENT, THEME_STORAGE_KEY } from "@/components/theme-utils";
import { ACCENT_CHANGED_EVENT, ACCENT_STORAGE_KEY, applyAccentColor, readAccentColor } from "@/components/theme-accent-utils";

// Keeps the html classes and accent attribute in step with this tab's account slot preferences and OS setting.
export function ThemeSync() {
	useEffect(() => {
		const media = window.matchMedia("(prefers-color-scheme: dark)");
		const sync = () => {
			applyTheme(readThemePreference());
			applyAccentColor(readAccentColor());
		};
		const onStorage = (event: Event) => {
			if (isMatchingAccountStorageEvent(event, THEME_STORAGE_KEY)) applyTheme(readThemePreference());
			if (isMatchingAccountStorageEvent(event, ACCENT_STORAGE_KEY)) applyAccentColor(readAccentColor());
		};
		sync();
		media.addEventListener("change", sync);
		window.addEventListener(THEME_CHANGED_EVENT, sync);
		window.addEventListener(ACCENT_CHANGED_EVENT, sync);
		window.addEventListener(ACCOUNT_PREFS_SYNC_EVENT, sync);
		window.addEventListener("storage", onStorage);
		return () => {
			media.removeEventListener("change", sync);
			window.removeEventListener(THEME_CHANGED_EVENT, sync);
			window.removeEventListener(ACCENT_CHANGED_EVENT, sync);
			window.removeEventListener(ACCOUNT_PREFS_SYNC_EVENT, sync);
			window.removeEventListener("storage", onStorage);
		};
	}, []);
	return null;
}
