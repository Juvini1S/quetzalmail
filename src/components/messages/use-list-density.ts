"use client";

import { useCallback, useSyncExternalStore } from "react";
import { ACCOUNT_PREFS_SYNC_EVENT, getAccountPreferenceKey, isMatchingAccountStorageEvent } from "@/lib/auth/account-path";

export type ListDensity = "compact" | "default" | "comfortable";

const STORAGE_KEY = "quetzalmail-list-density";
const CHANGE_EVENT = "quetzalmail:list-density-changed";

function normalizeDensity(raw: string | null): ListDensity {
	if (raw === "compact" || raw === "comfortable") return raw;
	return "default";
}

function readStored(): ListDensity {
	try {
		return normalizeDensity(localStorage.getItem(getAccountPreferenceKey(STORAGE_KEY)));
	} catch {
		return "default";
	}
}

function subscribe(onStoreChange: () => void): () => void {
	const onStorage = (event: Event) => {
		if (isMatchingAccountStorageEvent(event, STORAGE_KEY)) onStoreChange();
	};
	window.addEventListener(CHANGE_EVENT, onStoreChange);
	window.addEventListener(ACCOUNT_PREFS_SYNC_EVENT, onStoreChange);
	window.addEventListener("storage", onStorage);
	return () => {
		window.removeEventListener(CHANGE_EVENT, onStoreChange);
		window.removeEventListener(ACCOUNT_PREFS_SYNC_EVENT, onStoreChange);
		window.removeEventListener("storage", onStorage);
	};
}

function getServerSnapshot(): ListDensity {
	return "default";
}

/**
 * Row spacing density for mail lists (`compact`, `default`, `comfortable`).
 * Remembered per account slot (`/u/0`, `/u/1`, ...) and synced immediately across tabs of the same account.
 */
export function useListDensity(): [ListDensity, (next: ListDensity) => void] {
	const density = useSyncExternalStore(subscribe, readStored, getServerSnapshot);

	const update = useCallback((next: ListDensity) => {
		try {
			localStorage.setItem(getAccountPreferenceKey(STORAGE_KEY), next);
		} catch {
			// Private mode or blocked storage: the choice still applies for this session.
		}
		window.dispatchEvent(new Event(CHANGE_EVENT));
	}, []);

	return [density, update];
}
