"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "@/components/icons";
import { parseAccountIndexFromPath, withAccountPrefix } from "@/lib/auth/account-path";
import { useBranding } from "./branding-provider";
import { useSidebar } from "./sidebar-state";
import type { SidebarHeaderProps } from "./sidebar-state-types";
import { Tooltip } from "./ui/tooltip";
import { useLanguage } from "./language-provider";
import { BrandWordmark } from "./brand-wordmark";

export function SidebarHeader({ href, label }: SidebarHeaderProps) {
	const { t } = useLanguage();
	const pathname = usePathname();
	const accountIndex = parseAccountIndexFromPath(pathname);
	const branding = useBranding();
	const { minimal, toggle } = useSidebar();
	const toggleButton = <button type="button" onClick={toggle} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-neutral-600 hover:bg-neutral-200" aria-label={minimal ? t("navigation.expandMenu") : t("navigation.collapseMenu")}>
		{minimal ? <img src={branding.iconUrl} height={24} width={24} alt="" className="h-6 w-6 object-contain" /> : <Menu size={20} />}
	</button>;
	return (
		<div className={`flex h-10 items-center ${minimal ? "" : "gap-2 px-1"}`}>
			{minimal ? <Tooltip label={t("navigation.expandMenu")} placement="right">{toggleButton}</Tooltip> : toggleButton}
			{!minimal && <Link href={withAccountPrefix(href, accountIndex)} className="flex min-w-0 items-center gap-3"><img src={branding.iconUrl} height={32} width={32} alt="" /><BrandWordmark name={label ?? branding.appName} className="truncate text-lg text-neutral-800" /></Link>}
		</div>
	);
}
