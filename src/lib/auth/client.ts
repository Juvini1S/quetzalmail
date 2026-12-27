"use client";

import { getUserTimeZone } from "@/lib/time/utils";
import { clearUserTimeZonePreference } from "@/lib/time/client";
import {
	ACCOUNT_INDEX_HEADER,
	getBrowserAccountIndex,
	setBrowserTabAccountIndex,
} from "./account-path";
import type {
	AuthFetchOptions,
	AuthSessionChangedDetail,
	AuthSessionResponse,
} from "./client-types";

const SESSION_STORAGE_KEY = "quetzalmail-session-token";
export const AUTH_SESSION_CHANGED_EVENT = "quetzalmail:auth-session-changed";

function dispatchAuthSessionChanged(authenticated: boolean): void {
	if (typeof window === "undefined") return;
	window.dispatchEvent(
		new CustomEvent<AuthSessionChangedDetail>(AUTH_SESSION_CHANGED_EVENT, {
			detail: { authenticated },
		}),
	);
}

export function getClientSessionToken(): string | null {
	if (typeof window === "undefined") return null;
	return localStorage.getItem(SESSION_STORAGE_KEY);
}

/**
 * Identity key for client caches and realtime subscriptions. On `/u/<index>`
 * tabs it scopes by the tab's account slot so multiple accounts stay isolated
 * across tabs; on unprefixed tabs it falls back to the stored Bearer token.
 */
export function getClientAuthScopeKey(): string | null {
	const accountIndex = getBrowserAccountIndex();
	if (accountIndex !== null) return `u:${accountIndex}`;
	return getClientSessionToken();
}

export function setClientSessionToken(token: string): void {
	const previousToken = localStorage.getItem(SESSION_STORAGE_KEY);
	localStorage.setItem(SESSION_STORAGE_KEY, token);
	if (previousToken !== token) clearUserTimeZonePreference();
	if (previousToken !== token) dispatchAuthSessionChanged(true);
}

export function clearClientSessionToken(): void {
	localStorage.removeItem(SESSION_STORAGE_KEY);
	clearUserTimeZonePreference();
	dispatchAuthSessionChanged(false);
}

export function getAuthHeaders(headers?: HeadersInit): Headers {
	const nextHeaders = new Headers(headers);
	if (typeof window !== "undefined" && !nextHeaders.has("X-Time-Zone")) {
		nextHeaders.set("X-Time-Zone", getUserTimeZone());
	}
	const accountIndex = getBrowserAccountIndex();
	if (accountIndex !== null) {
		if (!nextHeaders.has(ACCOUNT_INDEX_HEADER)) {
			nextHeaders.set(ACCOUNT_INDEX_HEADER, String(accountIndex));
		}
		return nextHeaders;
	}
	const token = getClientSessionToken();
	if (token && !nextHeaders.has("Authorization")) {
		nextHeaders.set("Authorization", `Bearer ${token}`);
	}
	return nextHeaders;
}

export async function authFetch(input: RequestInfo | URL, init: AuthFetchOptions = {}): Promise<Response> {
	const { redirectOnUnauthorized = true, headers, ...requestInit } = init;
	const response = await fetch(input, {
		...requestInit,
		headers: getAuthHeaders(headers),
	});

	if (response.status === 401 && redirectOnUnauthorized && typeof window !== "undefined") {
		const accountIndex = getBrowserAccountIndex();
		if (accountIndex !== null) {
			setBrowserTabAccountIndex(null);
		} else {
			clearClientSessionToken();
		}
		window.location.assign("/login");
	}

	return response;
}

export async function persistAuthSession(response: Response): Promise<AuthSessionResponse> {
	const data = (await response.json()) as AuthSessionResponse;
	if (response.ok && data.token) {
		if (typeof data.accountIndex === "number") {
			setBrowserTabAccountIndex(data.accountIndex);
		}
		setClientSessionToken(data.token);
	}
	return data;
}
