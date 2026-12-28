"use client";

import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useRef,
	useState,
} from "react";
import type { ReactNode } from "react";
import {
	ALL_MAILBOXES_STORAGE_VALUE,
	clearMailboxesCache,
	fetchMailboxOptions,
	getSelectedMailboxStorageKey,
	isIdentityMailbox,
} from "./mailbox-provider-utils";
import {
	AUTH_SESSION_CHANGED_EVENT,
	getClientSessionToken,
} from "@/lib/auth/client";
import { getBrowserAccountIndex } from "@/lib/auth/account-path";

function mailboxScopeKey(): string | null {
	const accountIndex = getBrowserAccountIndex();
	return accountIndex !== null ? `u:${accountIndex}` : getClientSessionToken();
}
import { PROFILE_NAME_CHANGED_EVENT } from "@/lib/profile/name-client";
import { PROFILE_AVATAR_CHANGED_EVENT } from "@/lib/profile/avatar-client";
import type { AuthSessionChangedDetail } from "@/lib/auth/client-types";
import type { ProfileNameChangedDetail } from "@/lib/profile/types";

export type MailboxOption = {
	id: string;
	/** The owner of the mailbox, which is not the signed-in user for a shared mailbox they were given access to. */
	userId?: string;
	domainId: string;
	localPart: string;
	hostname: string;
	displayName: string | null;
	signature?: string | null;
	autoReplyEnabled?: boolean;
	autoReplySubject?: string;
	autoReplyBody?: string;
	autoReplyStartAt?: string | null;
	autoReplyEndAt?: string | null;
	hasAvatar?: boolean;
	type?: "personal" | "shared";
	permission?: "read_only" | "send_as" | "send_on_behalf" | "full_access";
	isPrimary?: boolean;
	senderAddresses?: string[];
};

type MailboxContextValue = {
	selectedMailbox: MailboxOption | null;
	setSelectedMailbox: (mb: MailboxOption | null) => void;
	/** True when the user chose Unified Inbox ("All inboxes") across all accessible mailboxes. */
	allMailboxes: boolean;
	setAllMailboxes: (enabled: boolean) => void;
	mailboxes: MailboxOption[];
	isLoading: boolean;
};

const MailboxContext = createContext<MailboxContextValue | null>(null);

export function useSelectedMailbox() {
	const ctx = useContext(MailboxContext);
	if (!ctx) throw new Error("useSelectedMailbox must be used within MailboxProvider");
	return ctx;
}

export function useOptionalSelectedMailbox() {
	return useContext(MailboxContext);
}

export function MailboxProvider({ children }: { children: ReactNode }) {
	const [mailboxes, setMailboxes] = useState<MailboxOption[]>([]);
	const [selectedMailbox, setSelectedMailboxState] = useState<MailboxOption | null>(null);
	const [allMailboxes, setAllMailboxesState] = useState(false);
	const [isLoading, setIsLoading] = useState(true);

	const loadId = useRef(0);

	const loadMailboxes = useCallback(() => {
		const id = ++loadId.current;
		const sessionToken = mailboxScopeKey();
		const isCurrent = () => id === loadId.current && sessionToken === mailboxScopeKey();

		fetchMailboxOptions(false, true)
			.then((items) => {
				if (!isCurrent()) return;
				setMailboxes(items);

				const storageKey = getSelectedMailboxStorageKey();
				const storedId = localStorage.getItem(storageKey);
				const primary = items.find((mb) => mb.isPrimary) ?? items[0] ?? null;

				if (storedId === ALL_MAILBOXES_STORAGE_VALUE && items.length > 1) {
					setAllMailboxesState(true);
					setSelectedMailboxState(primary);
					return;
				}

				setAllMailboxesState(false);
				if (storedId) {
					const found = items.find((mb) => mb.id === storedId);
					if (found) {
						setSelectedMailboxState(found);
						return;
					}
				}

				if (primary) {
					setSelectedMailboxState(primary);
					localStorage.setItem(storageKey, primary.id);
				}
			})
			.catch(() => {})
			.finally(() => {
				if (isCurrent()) setIsLoading(false);
			});
	}, []);

	useEffect(() => {
		loadMailboxes();
		return () => {
			// Invalidate any request still in flight.
			loadId.current += 1;
		};
	}, [loadMailboxes]);

	useEffect(() => {
		function resetMailboxState(event: Event) {
			setMailboxes([]);
			setSelectedMailboxState(null);
			setAllMailboxesState(false);
			setIsLoading(true);
			// Signing out has no mailboxes to load.
			if ((event as CustomEvent<AuthSessionChangedDetail>).detail?.authenticated === false) return;
			// The provider outlives an account switch, so load the new account's mailboxes.
			loadMailboxes();
		}

		window.addEventListener(AUTH_SESSION_CHANGED_EVENT, resetMailboxState);
		return () => window.removeEventListener(AUTH_SESSION_CHANGED_EVENT, resetMailboxState);
	}, [loadMailboxes]);

	useEffect(() => {
		function updatePersonalMailboxNames(event: Event) {
			const { name } = (event as CustomEvent<ProfileNameChangedDetail>).detail;
			clearMailboxesCache();
			// Only the primary mailbox follows the profile name; the rest keep their own.
			setMailboxes((items) => items.map((mailbox) => (
				isIdentityMailbox(mailbox) ? { ...mailbox, displayName: name } : mailbox
			)));
			setSelectedMailboxState((mailbox) => (
				mailbox && isIdentityMailbox(mailbox) ? { ...mailbox, displayName: name } : mailbox
			));
		}

		window.addEventListener(PROFILE_NAME_CHANGED_EVENT, updatePersonalMailboxNames);
		return () => window.removeEventListener(PROFILE_NAME_CHANGED_EVENT, updatePersonalMailboxNames);
	}, []);

	useEffect(() => {
		function updatePersonalMailboxAvatars() {
			clearMailboxesCache();
			setMailboxes((items) => items.map((mailbox) => (
				isIdentityMailbox(mailbox) ? { ...mailbox, hasAvatar: true } : mailbox
			)));
			setSelectedMailboxState((mailbox) => (
				mailbox && isIdentityMailbox(mailbox) ? { ...mailbox, hasAvatar: true } : mailbox
			));
		}

		window.addEventListener(PROFILE_AVATAR_CHANGED_EVENT, updatePersonalMailboxAvatars);
		return () => window.removeEventListener(PROFILE_AVATAR_CHANGED_EVENT, updatePersonalMailboxAvatars);
	}, []);

	const setSelectedMailbox = useCallback((mb: MailboxOption | null) => {
		setAllMailboxesState(false);
		setSelectedMailboxState((current) => (current?.id === mb?.id ? current : mb));
		const storageKey = getSelectedMailboxStorageKey();
		if (mb) {
			setMailboxes((items) => items.map((item) => (item.id === mb.id && item !== mb ? mb : item)));
			localStorage.setItem(storageKey, mb.id);
		} else {
			localStorage.removeItem(storageKey);
		}
	}, []);

	const setAllMailboxes = useCallback((enabled: boolean) => {
		const storageKey = getSelectedMailboxStorageKey();
		if (enabled && mailboxes.length > 1) {
			setAllMailboxesState(true);
			localStorage.setItem(storageKey, ALL_MAILBOXES_STORAGE_VALUE);
		} else {
			setAllMailboxesState(false);
			if (selectedMailbox) localStorage.setItem(storageKey, selectedMailbox.id);
		}
	}, [mailboxes.length, selectedMailbox]);

	return (
		<MailboxContext.Provider value={{ selectedMailbox, setSelectedMailbox, allMailboxes, setAllMailboxes, mailboxes, isLoading }}>
			{children}
		</MailboxContext.Provider>
	);
}
