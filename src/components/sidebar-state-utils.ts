import { getAccountPreferenceKey } from "@/lib/auth/account-path";

const SIDEBAR_MINIMAL_STORAGE_KEY = "quetzalmail-sidebar-minimal";

export const sidebarBootstrapScript = `(() => {
	try {
		const match = location.pathname.match(/^\\/u\\/([0-9])(\\/|$)/);
		const rawIdx = match ? match[1] : sessionStorage.getItem("quetzalmail:tab-account-index");
		const idx = rawIdx && /^[0-9]$/.test(rawIdx) ? Number(rawIdx) : 0;
		const suffix = idx > 0 ? ":u:" + idx : "";
		const minimalKey = "quetzalmail-sidebar-minimal" + suffix;
		const widthKey = "quetzalmail-column-width:sidebar" + suffix;
		let minimal = localStorage.getItem(minimalKey);
		let width = localStorage.getItem(widthKey);
		if (minimal === null && !suffix) {
			const keys = Object.keys(localStorage).filter((key) => key.startsWith("quetzalmail-sidebar-minimal:") && !key.startsWith("quetzalmail-sidebar-minimal:u:"));
			if (keys.length === 1) minimal = localStorage.getItem(keys[0]);
		}
		if (width === null && !suffix) {
			const keys = Object.keys(localStorage).filter((key) => key.startsWith("quetzalmail-column-width:sidebar:") && !key.startsWith("quetzalmail-column-width:sidebar:u:"));
			if (keys.length === 1) width = localStorage.getItem(keys[0]);
		}
		if (minimal === "true") document.documentElement.style.setProperty("--persisted-sidebar-width", "72px");
		else if (width !== null && Number.isFinite(Number(width))) document.documentElement.style.setProperty("--persisted-sidebar-width", Math.max(200, Math.min(480, Number(width))) + "px");
	} catch {}
})();`;

export function syncInitialSidebarWidth(width: number, minimal: boolean): void {
	if (typeof document === "undefined") return;
	document.documentElement.style.setProperty("--persisted-sidebar-width", `${minimal ? 72 : width}px`);
}

export function readInitialSidebarMinimal(): boolean {
	if (typeof window === "undefined") return false;
	try {
		const key = getAccountPreferenceKey(SIDEBAR_MINIMAL_STORAGE_KEY);
		const saved = localStorage.getItem(key);
		if (saved !== null) return saved === "true";
		if (key === SIDEBAR_MINIMAL_STORAGE_KEY) {
			const userKeys = Object.keys(localStorage).filter((k) => k.startsWith(`${SIDEBAR_MINIMAL_STORAGE_KEY}:`) && !k.startsWith(`${SIDEBAR_MINIMAL_STORAGE_KEY}:u:`));
			return userKeys.length === 1 && localStorage.getItem(userKeys[0]) === "true";
		}
		return false;
	} catch {
		return false;
	}
}

export function saveInitialSidebarMinimal(minimal: boolean): void {
	try {
		localStorage.setItem(getAccountPreferenceKey(SIDEBAR_MINIMAL_STORAGE_KEY), String(minimal));
	} catch {
		// Storage can be unavailable in private windows.
	}
}
