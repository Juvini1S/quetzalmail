"use client";

import { useCallback, useSyncExternalStore } from "react";
import { ACCOUNT_PREFS_SYNC_EVENT, getAccountPreferenceKey, isMatchingAccountStorageEvent } from "@/lib/auth/account-path";

const STORAGE_KEY = "quetzalmail-conversation-view";
const CHANGE_EVENT = "quetzalmail:conversation-view-changed";

function readStored(): boolean {
	try {
		return localStorage.getItem(getAccountPreferenceKey(STORAGE_KEY)) !== "off";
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
 * Whether lists collapse each conversation to one row. On by default and
 * remembered per account slot; every open list for that account follows a change immediately.
 */
export function useConversationView(): [boolean, (next: boolean) => void] {
	const enabled = useSyncExternalStore(subscribe, readStored, getServerSnapshot);

	const update = useCallback((next: boolean) => {
		try {
			localStorage.setItem(getAccountPreferenceKey(STORAGE_KEY), next ? "on" : "off");
		} catch {
			// Private mode or blocked storage: the toggle still applies for this page.
		}
		window.dispatchEvent(new Event(CHANGE_EVENT));
	}, []);

	return [enabled, update];
}
