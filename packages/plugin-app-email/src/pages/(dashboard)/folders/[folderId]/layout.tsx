"use client";

import { redirect, usePathname } from "next/navigation";
import { parseAccountIndexFromPath, stripAccountPrefix, withAccountPrefix } from "@mailflare/plugin-sdk/host/lib/auth/account-path";

/** Folders were renamed to labels. Old links land on the same list. */
export default function CustomFolderLayout(_props: { children: React.ReactNode }) {
	const pathname = usePathname();
	const accountIndex = parseAccountIndexFromPath(pathname);
	const target = stripAccountPrefix(pathname).replace(/^\/folders(?=\/)/, "/labels");
	return redirect(withAccountPrefix(target, accountIndex));
}
