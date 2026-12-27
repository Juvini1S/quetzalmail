"use client";

import { useEffect, useState } from "react";
import { getMailboxFolders } from "@mailflare/plugin-sdk/host/lib/folders/client";
import { getClientSessionToken } from "@mailflare/plugin-sdk/host/lib/auth/client";
import { getBrowserAccountIndex } from "@mailflare/plugin-sdk/host/lib/auth/account-path";

function folderHookScopeKey(): string | null {
	const accountIndex = getBrowserAccountIndex();
	return accountIndex !== null ? `u:${accountIndex}` : getClientSessionToken();
}
import type { CustomFolder } from "../dashboard-nav-types";

export function useMailboxFolders(mailboxId: string | undefined): CustomFolder[] {
	const [fetched, setFetched] = useState<{ mailboxId: string; sessionToken: string | null; folders: CustomFolder[] } | null>(null);

	useEffect(() => {
		if (!mailboxId) return;
		let cancelled = false;
		const load = () => {
			getMailboxFolders<{ folders?: CustomFolder[] }>(mailboxId)
				.then((data) => {
					const folders = data.folders ?? [];
					if (!cancelled) setFetched({ mailboxId, sessionToken: folderHookScopeKey(), folders });
				})
				.catch(() => undefined);
		};
		load();
		window.addEventListener("quetzalmail:folders-changed", load);
		return () => {
			cancelled = true;
			window.removeEventListener("quetzalmail:folders-changed", load);
		};
	}, [mailboxId]);

	if (!mailboxId) return [];
	return fetched?.mailboxId === mailboxId && fetched.sessionToken === folderHookScopeKey() ? fetched.folders : [];
}
