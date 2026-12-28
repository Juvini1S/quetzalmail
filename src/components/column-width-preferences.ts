import { getAccountPreferenceKey } from "@/lib/auth/account-path";
import type { ColumnWidthPreference } from "./column-width-preferences-types";

function storageKey(userId: string, column: ColumnWidthPreference) {
	return `quetzalmail-column-width:${column}:${userId}`;
}

function immediateStorageKey(column: ColumnWidthPreference) {
	return getAccountPreferenceKey(`quetzalmail-column-width:${column}`);
}

export function readInitialColumnWidth(column: ColumnWidthPreference, fallback: number, min: number, max: number) {
	if (typeof window === "undefined") return fallback;
	try {
		const baseKey = `quetzalmail-column-width:${column}`;
		const key = immediateStorageKey(column);
		let stored = localStorage.getItem(key);
		if (stored === null && key === baseKey) {
			const prefix = `${baseKey}:`;
			const userKeys = Object.keys(localStorage).filter((k) => k.startsWith(prefix) && !k.startsWith(`${baseKey}:u:`));
			if (userKeys.length === 1) stored = localStorage.getItem(userKeys[0]);
		}
		if (stored === null) return fallback;
		const width = Number(stored);
		return Number.isFinite(width) ? Math.max(min, Math.min(max, width)) : fallback;
	} catch {
		return fallback;
	}
}

export function readColumnWidth(userId: string, column: ColumnWidthPreference, fallback: number, min: number, max: number) {
	try {
		const stored = localStorage.getItem(storageKey(userId, column));
		if (stored === null) return fallback;
		const width = Number(stored);
		return Number.isFinite(width) ? Math.max(min, Math.min(max, width)) : fallback;
	} catch {
		return fallback;
	}
}

export function saveColumnWidth(userId: string | null, column: ColumnWidthPreference, width: number) {
	try {
		localStorage.setItem(immediateStorageKey(column), String(width));
		if (userId) localStorage.setItem(storageKey(userId, column), String(width));
	} catch {
		// Storage can be unavailable; resizing still works for this session.
	}
}
