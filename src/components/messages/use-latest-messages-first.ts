import { useCallback, useEffect, useState } from "react";
import { ACCOUNT_PREFS_SYNC_EVENT, getAccountPreferenceKey, isMatchingAccountStorageEvent } from "@/lib/auth/account-path";

const STORAGE_KEY = "quetzalmail-latest-messages-first";
const CHANGE_EVENT = "quetzalmail:latest-messages-first-changed";

function readStored(): boolean {
	try {
		return localStorage.getItem(getAccountPreferenceKey(STORAGE_KEY)) !== "off";
	} catch {
		return true;
	}
}

/** Whether conversations display newest to oldest. Enabled by default, isolated per account slot. */
export function useLatestMessagesFirst(): [boolean, (next: boolean) => void] {
	const [enabled, setEnabled] = useState(true);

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
