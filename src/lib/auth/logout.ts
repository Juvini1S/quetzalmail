import { authFetch, clearClientSessionToken, setClientSessionToken } from "@/lib/auth/client";
import { getBrowserAccountIndex, setBrowserTabAccountIndex } from "@/lib/auth/account-path";
import { setAppBadgeCount } from "@/lib/push/app-badge";

/** Returns true when another signed-in account on this browser took over. */
export async function logoutClientSession(): Promise<boolean> {
	const tabAccountIndex = getBrowserAccountIndex();
	let nextToken: string | undefined;
	let nextAccountIndex: number | undefined;
	try {
		const response = await authFetch("/api/auth/logout", {
			method: "POST",
			redirectOnUnauthorized: false,
		});
		const data = (await response.json().catch(() => null)) as { token?: string; accountIndex?: number } | null;
		nextToken = data?.token;
		nextAccountIndex = typeof data?.accountIndex === "number" ? data.accountIndex : undefined;
	} catch {
		// Local logout must complete even when the server request is unavailable.
	} finally {
		if (tabAccountIndex !== null) {
			setBrowserTabAccountIndex(nextAccountIndex ?? null);
		} else {
			clearClientSessionToken();
		}
		setAppBadgeCount(0);
	}
	if (!nextToken) {
		if (tabAccountIndex !== null) clearClientSessionToken();
		return false;
	}
	if (tabAccountIndex === null) setClientSessionToken(nextToken);
	return true;
}
