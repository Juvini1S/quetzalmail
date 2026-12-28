import { getAccountPreferenceKey } from "@/lib/auth/account-path";

export type ThemePreference = "light" | "dark" | "system";

export const THEME_STORAGE_KEY = "quetzalmail-theme";
export const THEME_CHANGED_EVENT = "quetzalmail:theme-changed";

// Runs in <head> before paint, so the first frame already has the right theme and accent for this
// tab's account slot (`/u/1`, `/u/2`, ...). Keep it in sync with resolveTheme/applyTheme below.
export const themeBootstrapScript = `(() => {
	try {
		const match = location.pathname.match(/^\\/u\\/([0-9])(\\/|$)/);
		const rawIdx = match ? match[1] : sessionStorage.getItem("quetzalmail:tab-account-index");
		const idx = rawIdx && /^[0-9]$/.test(rawIdx) ? Number(rawIdx) : 0;
		const suffix = idx > 0 ? ":u:" + idx : "";
		const saved = localStorage.getItem("quetzalmail-theme" + suffix);
		const preference = saved === "light" || saved === "dark" ? saved : "system";
		const dark = preference === "dark" || (preference === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
		document.documentElement.classList.toggle("dark", dark);
		document.documentElement.classList.toggle("light", !dark);
		const accent = localStorage.getItem("quetzalmail-accent" + suffix);
		if (accent === "blue" || accent === "indigo" || accent === "amber" || accent === "rose" || accent === "slate") {
			document.documentElement.dataset.accent = accent;
		} else {
			delete document.documentElement.dataset.accent;
		}
	} catch {}
})();`;

export function isThemePreference(value: unknown): value is ThemePreference {
	return value === "light" || value === "dark" || value === "system";
}

export function readThemePreference(): ThemePreference {
	if (typeof window === "undefined") return "system";
	try {
		const saved = localStorage.getItem(getAccountPreferenceKey(THEME_STORAGE_KEY));
		return isThemePreference(saved) ? saved : "system";
	} catch {
		return "system";
	}
}

export function resolveTheme(preference: ThemePreference): "light" | "dark" {
	if (preference !== "system") return preference;
	if (typeof window === "undefined") return "light";
	return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function applyTheme(preference: ThemePreference): void {
	if (typeof document === "undefined") return;
	const dark = resolveTheme(preference) === "dark";
	document.documentElement.classList.toggle("dark", dark);
	document.documentElement.classList.toggle("light", !dark);
}

export function saveThemePreference(preference: ThemePreference): void {
	try {
		const key = getAccountPreferenceKey(THEME_STORAGE_KEY);
		if (preference === "system") localStorage.removeItem(key);
		else localStorage.setItem(key, preference);
	} catch {
		// Storage can be unavailable in private windows; the theme still applies for this page.
	}
	applyTheme(preference);
	if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(THEME_CHANGED_EVENT, { detail: preference }));
}
