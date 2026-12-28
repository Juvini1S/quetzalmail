"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
	ACCOUNT_PREFS_SYNC_EVENT,
	getAccountPreferenceKey,
	isMatchingAccountStorageEvent,
} from "@/lib/auth/account-path";

export type ReaderFontSize = "small" | "normal" | "large";

export const READER_FONT_SIZE_STORAGE_KEY = "quetzalmail-reader-font-size";
export const READER_FONT_SIZE_CHANGED_EVENT = "quetzalmail:reader-font-size-changed";

export const READER_FONT_SIZE_PX: Record<ReaderFontSize, number> = {
	small: 13,
	normal: 14,
	large: 16,
};

export function isReaderFontSize(value: unknown): value is ReaderFontSize {
	return value === "small" || value === "normal" || value === "large";
}

export function readReaderFontSize(): ReaderFontSize {
	if (typeof window === "undefined") return "normal";
	try {
		const raw = window.localStorage.getItem(getAccountPreferenceKey(READER_FONT_SIZE_STORAGE_KEY));
		return isReaderFontSize(raw) ? raw : "normal";
	} catch {
		return "normal";
	}
}

export function saveReaderFontSize(size: ReaderFontSize): void {
	if (typeof window === "undefined") return;
	try {
		const key = getAccountPreferenceKey(READER_FONT_SIZE_STORAGE_KEY);
		if (size === "normal") window.localStorage.removeItem(key);
		else window.localStorage.setItem(key, size);
	} catch {
		// Private browsing or blocked storage.
	}
	window.dispatchEvent(new CustomEvent(READER_FONT_SIZE_CHANGED_EVENT, { detail: size }));
}

function subscribe(onChange: () => void) {
	const onStorage = (event: Event) => {
		if (isMatchingAccountStorageEvent(event, READER_FONT_SIZE_STORAGE_KEY)) onChange();
	};
	window.addEventListener(READER_FONT_SIZE_CHANGED_EVENT, onChange);
	window.addEventListener(ACCOUNT_PREFS_SYNC_EVENT, onChange);
	window.addEventListener("storage", onStorage);
	return () => {
		window.removeEventListener(READER_FONT_SIZE_CHANGED_EVENT, onChange);
		window.removeEventListener(ACCOUNT_PREFS_SYNC_EVENT, onChange);
		window.removeEventListener("storage", onStorage);
	};
}

const serverSnapshot = (): ReaderFontSize => "normal";

export function useReaderFontSize(): [ReaderFontSize, (next: ReaderFontSize) => void] {
	const size = useSyncExternalStore(subscribe, readReaderFontSize, serverSnapshot);
	const setSize = useCallback((next: ReaderFontSize) => {
		saveReaderFontSize(next);
	}, []);
	return [size, setSize];
}
