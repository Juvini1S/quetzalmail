"use client";

import { useCallback, useSyncExternalStore } from "react";

export type ListDensity = "compact" | "default" | "comfortable";

const STORAGE_KEY = "quetzalmail-list-density";
const CHANGE_EVENT = "quetzalmail:list-density-changed";

function normalizeDensity(raw: string | null): ListDensity {
	if (raw === "compact" || raw === "comfortable") return raw;
	return "default";
}

function readStored(): ListDensity {
	try {
		return normalizeDensity(localStorage.getItem(STORAGE_KEY));
	} catch {
		return "default";
	}
}

function subscribe(onStoreChange: () => void): () => void {
	window.addEventListener(CHANGE_EVENT, onStoreChange);
	window.addEventListener("storage", onStoreChange);
	return () => {
		window.removeEventListener(CHANGE_EVENT, onStoreChange);
		window.removeEventListener("storage", onStoreChange);
	};
}

function getServerSnapshot(): ListDensity {
	return "default";
}

/**
 * Row spacing density for mail lists (`compact`, `default`, `comfortable`).
 * Remembered per browser and synced immediately across open lists.
 */
export function useListDensity(): [ListDensity, (next: ListDensity) => void] {
	const density = useSyncExternalStore(subscribe, readStored, getServerSnapshot);

	const update = useCallback((next: ListDensity) => {
		try {
			localStorage.setItem(STORAGE_KEY, next);
		} catch {
			// Private mode or blocked storage: the choice still applies for this session.
		}
		window.dispatchEvent(new Event(CHANGE_EVENT));
	}, []);

	return [density, update];
}
