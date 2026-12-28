import { useCallback, useLayoutEffect, useState } from "react";
import { ACCOUNT_PREFS_SYNC_EVENT, getAccountPreferenceKey, isMatchingAccountStorageEvent } from "@/lib/auth/account-path";

const STORAGE_KEY = "quetzalmail-two-column-reading";
const CHANGE_EVENT = "quetzalmail:two-column-reading-changed";

function readStored() {
	try {
		return localStorage.getItem(getAccountPreferenceKey(STORAGE_KEY)) !== "off";
	} catch {
		return true;
	}
}

export function useTwoColumnReading(): [boolean, (enabled: boolean) => void] {
	const [enabled, setEnabled] = useState(true);

	useLayoutEffect(() => {
		const sync = () => setEnabled(readStored());
		const onStorage = (event: Event) => {
			if (isMatchingAccountStorageEvent(event, STORAGE_KEY)) sync();
		};
		sync();
		window.addEventListener(CHANGE_EVENT, sync);
		window.addEventListener(ACCOUNT_PREFS_SYNC_EVENT, sync);
		window.addEventListener("storage", onStorage);
		return () => {
			window.removeEventListener(CHANGE_EVENT, sync);
			window.removeEventListener(ACCOUNT_PREFS_SYNC_EVENT, sync);
			window.removeEventListener("storage", onStorage);
		};
	}, []);

	const update = useCallback((next: boolean) => {
		try {
			localStorage.setItem(getAccountPreferenceKey(STORAGE_KEY), next ? "on" : "off");
		} catch {
			// The preference still applies until this page is closed.
		}
		setEnabled(next);
		window.dispatchEvent(new Event(CHANGE_EVENT));
	}, []);

	return [enabled, update];
}
