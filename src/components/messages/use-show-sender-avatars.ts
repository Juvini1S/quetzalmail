"use client";

import { useCallback, useSyncExternalStore } from "react";
import { ACCOUNT_PREFS_SYNC_EVENT, getAccountPreferenceKey, isMatchingAccountStorageEvent } from "@/lib/auth/account-path";

const STORAGE_KEY = "quetzalmail-show-sender-avatars";
const CHANGE_EVENT = "quetzalmail:show-sender-avatars-changed";

function readStored(): boolean {
	try {
		const raw = localStorage.getItem(getAccountPreferenceKey(STORAGE_KEY));
		if (raw === "false") return false;
		return true;
	} catch {
		return true;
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

function getServerSnapshot(): boolean {
	return true;
}

/**
 * Whether mail list rows display sender initial avatars (which transition to
 * selection checkboxes on hover or when selecting). Isolated per account slot.
 */
export function useShowSenderAvatars(): [boolean, (next: boolean) => void] {
	const enabled = useSyncExternalStore(subscribe, readStored, getServerSnapshot);

	const update = useCallback((next: boolean) => {
		try {
			localStorage.setItem(getAccountPreferenceKey(STORAGE_KEY), next ? "true" : "false");
		} catch {
			// Private mode or blocked storage: keep default behavior.
		}
		window.dispatchEvent(new Event(CHANGE_EVENT));
	}, []);

	return [enabled, update];
}
