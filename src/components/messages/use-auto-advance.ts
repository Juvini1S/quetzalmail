import { useCallback, useEffect, useState } from "react";
import { ACCOUNT_PREFS_SYNC_EVENT, getAccountPreferenceKey, isMatchingAccountStorageEvent } from "@/lib/auth/account-path";

const STORAGE_KEY = "quetzalmail-auto-advance";
const CHANGE_EVENT = "quetzalmail:auto-advance-changed";

function readStored(): boolean {
	try {
		return localStorage.getItem(getAccountPreferenceKey(STORAGE_KEY)) === "on";
	} catch {
		return false;
	}
}

/** Whether archiving or deleting an open message opens the next one instead of the list. Isolated per account slot. */
export function useAutoAdvanceEnabled(): [boolean, (next: boolean) => void] {
	const [enabled, setEnabled] = useState(false);

	useEffect(() => {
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
			// Private mode or blocked storage: the toggle still applies for this page.
		}
		setEnabled(next);
		window.dispatchEvent(new Event(CHANGE_EVENT));
	}, []);

	return [enabled, update];
}
