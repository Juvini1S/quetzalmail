"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { parseAccountIndexFromPath, stripAccountPrefix, withAccountPrefix } from "@/lib/auth/account-path";
import { getLegacySettingsHref } from "@/components/settings/settings-modal-utils";

/** Settings live in a modal; old `/settings/...` URLs open it over the inbox. */
export default function SettingsLayout() {
	const rawPathname = usePathname();
	const router = useRouter();

	useEffect(() => {
		const accountIndex = parseAccountIndexFromPath(rawPathname);
		const target = getLegacySettingsHref(stripAccountPrefix(rawPathname), window.location.search, window.location.hash);
		router.replace(withAccountPrefix(target, accountIndex));
	}, [rawPathname, router]);

	return null;
}
