"use client";

import { getAccountScopedStorageKey } from "@/lib/auth/account-path";
import { clearUserTimeZoneCache } from "./utils";

export const USER_TIME_ZONE_STORAGE_KEY = "quetzalmail-user-time-zone";
export const USER_TIME_ZONE_CHANGED_EVENT = "quetzalmail:user-time-zone-changed";

export function getUserTimeZoneStorageKey(accountIndex?: number | null): string {
	return getAccountScopedStorageKey(USER_TIME_ZONE_STORAGE_KEY, accountIndex);
}

/**
 * Only reload another tab when the same account slot actually changes its
 * time zone preference — never when another open account initializes or
 * writes its own slot.
 */
export function shouldReloadForTimeZoneStorageEvent(
	event: Pick<StorageEvent, "key" | "oldValue" | "newValue">,
	accountIndex?: number | null,
): boolean {
	if (event.key !== getUserTimeZoneStorageKey(accountIndex)) return false;
	if (!event.oldValue || !event.newValue) return false;
	try {
		const previous = JSON.parse(event.oldValue) as { userId?: unknown; timeZone?: unknown } | null;
		const next = JSON.parse(event.newValue) as { userId?: unknown; timeZone?: unknown } | null;
		if (!previous || !next) return false;
		if (typeof previous.userId === "string" && typeof next.userId === "string" && previous.userId !== next.userId) {
			return false;
		}
		return (previous.timeZone ?? null) !== (next.timeZone ?? null);
	} catch {
		return false;
	}
}

export function saveUserTimeZonePreference(userId: string, timeZone: string | null): void {
	const next = JSON.stringify({ userId, timeZone });
	const key = getUserTimeZoneStorageKey();
	try {
		if (localStorage.getItem(key) === next) return;
		localStorage.setItem(key, next);
	} catch { /* Saving on the server remains authoritative. */ }
	clearUserTimeZoneCache();
	window.dispatchEvent(new Event(USER_TIME_ZONE_CHANGED_EVENT));
}

export function clearUserTimeZonePreference(): void {
	try { localStorage.removeItem(getUserTimeZoneStorageKey()); }
	catch { /* Storage is optional. */ }
	clearUserTimeZoneCache();
}
