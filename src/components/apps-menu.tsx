"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import { ArrowRight, HelpCircle, LayoutGrid, More01 } from "@/components/icons";
import { useBranding } from "@/components/branding-provider";
import { parseAccountIndexFromPath, stripAccountPrefix, withAccountPrefix } from "@/lib/auth/account-path";
import { useLanguage } from "@/components/language-provider";
import { useDismissible } from "@/components/use-dismissible";
import { headerButtonClass } from "@/components/page-header-utils";
import { AppIcon, ToolbarButton, zLayer } from "@/design-system";
import type { MenuApp } from "@/lib/apps/availability-utils";
import type { TranslationKey } from "@/lib/i18n/types";
import { cn } from "@/lib/utils";
import { useVisibleApps } from "@/plugins/use-visible-apps";
import type { AppsMenuProps } from "./mailbox-selector-types";

const FIRST_APPS: MenuApp[] = [
	{ id: "app-email", href: "/inbox", labelKey: "apps.email", icon: "/app-icons/app-email.png", menu: true, order: 10 },
	{ id: "app-calendar", href: "/calendar", labelKey: "account.calendar", icon: "/app-icons/app-calendar.png", menu: true, order: 20 },
	{ id: "app-booking", href: "/booking", labelKey: "calendar.bookings", icon: "/app-icons/app-booking.png", menu: true, order: 30 },
	{ id: "app-drive", href: "/drive", labelKey: "account.drive", icon: "/app-icons/app-drive.png", menu: true, order: 40 },
	{ id: "app-contacts", href: "/contacts", labelKey: "navigation.contacts", icon: "/app-icons/app-contacts.png", menu: true, order: 50 },
	{ id: "app-calls", href: "/calls", labelKey: "videoCalls.page.title", icon: "/app-icons/app-calls.png", menu: true, order: 60 },
];

const MAIL_PATH_PREFIXES = [
	"/inbox",
	"/sent",
	"/drafts",
	"/starred",
	"/snoozed",
	"/scheduled",
	"/archived",
	"/spam",
	"/trash",
	"/promotions",
	"/subscriptions",
	"/folders",
	"/labels",
	"/compose",
];

function isAppActive(basePathname: string, app: MenuApp): boolean {
	if (app.id === "app-email" || app.href === "/inbox") {
		return MAIL_PATH_PREFIXES.some((prefix) => basePathname === prefix || basePathname.startsWith(`${prefix}/`));
	}
	return basePathname === app.href || basePathname.startsWith(`${app.href}/`);
}

export function AppsMenu({ user }: AppsMenuProps) {
	const { t } = useLanguage();
	const branding = useBranding();
	const pathname = usePathname();
	const accountIndex = parseAccountIndexFromPath(pathname);
	const basePathname = stripAccountPrefix(pathname);
	const [open, setOpen] = useState(false);
	const ref = useRef<HTMLDivElement>(null);
	useDismissible(open, () => setOpen(false), ref);

	const visible = useVisibleApps(user?.id);
	// Every app registers its own entry (link, name, icon, order in its package.json), and the installation sends the
	// ones that are on for this account. Until that answer arrives the menu shows the six first-party apps.
	const items: MenuApp[] = visible ?? FIRST_APPS.filter((app) => (app.id === "app-calendar" || app.id === "app-booking" ? user?.calendarEnabled !== false : app.id === "app-drive" ? user?.driveEnabled !== false : true));
	const menuItems = items.filter((app) => app.menu);
	const isDefaultBrand = !branding.hasCustomIcon && branding.appName === "QuetzalMail";
	const launcherHref = withAccountPrefix("/launch", accountIndex);
	const launcherActive = basePathname === "/launch";

	return (
		<div ref={ref} className="relative">
			<ToolbarButton label={t("account.openApps")} icon={<More01 strokeWidth={5} size={20} />} className={headerButtonClass} onClick={() => setOpen((value) => !value)} aria-expanded={open} />
			{open && (
				<div className={cn(zLayer.menuRaised, "absolute right-0 top-14 w-[336px] max-w-[calc(100vw-1rem)] rounded-3xl border border-line bg-surface-muted p-3 shadow-2xl")}>
					{/* Top strip */}
					<div className="flex items-center justify-between px-2 pb-2 pt-0.5">
						<span className="text-xs font-semibold uppercase tracking-wide text-fg-muted">
							{t("account.apps")}
						</span>
						<Link
							href={launcherHref}
							onClick={() => setOpen(false)}
							aria-current={launcherActive ? "page" : undefined}
							className={cn(
								"inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-colors duration-200",
								launcherActive
									? "bg-accent-surface text-accent-strong"
									: "text-accent hover:bg-surface hover:text-accent-strong",
							)}
						>
							<LayoutGrid size={13} aria-hidden="true" />
							{t("apps.launcher")}
						</Link>
					</div>

					{/* App tiles grid card */}
					<div className="rounded-2xl border border-line-subtle bg-surface p-2">
						<div className="grid grid-cols-3 gap-1.5">
							{menuItems.map((app) => {
								const active = isAppActive(basePathname, app);
								return (
									<Link
										key={app.href}
										href={withAccountPrefix(app.href, accountIndex)}
										onClick={() => setOpen(false)}
										aria-current={active ? "page" : undefined}
										className={cn(
											"group relative flex flex-col items-center gap-1.5 rounded-2xl px-2 py-3 text-center text-xs transition-colors duration-200",
											active
												? "bg-accent-surface font-semibold text-accent-strong ring-1 ring-accent-selected"
												: "font-medium text-fg-body hover:bg-surface-muted",
										)}
									>
										{active && (
											<span
												className="absolute right-2.5 top-2.5 h-1.5 w-1.5 rounded-full bg-primary"
												aria-hidden="true"
											/>
										)}
										<AppIcon src={app.icon} className="size-11 md:size-11 transition-transform duration-200 group-hover:scale-105 motion-reduce:transition-none" />
										<span className="max-w-full truncate">{t(app.labelKey as TranslationKey)}</span>
									</Link>
								);
							})}
						</div>
					</div>

					{/* Guides & support link (hidden on white-label Pro/Team custom branding) */}
					{isDefaultBrand && (
						<a
							href="https://www.quetzalmail.com/docs"
							target="_blank"
							rel="noopener noreferrer"
							onClick={() => setOpen(false)}
							className="mt-2 flex items-center gap-3 rounded-2xl border border-line-subtle bg-surface px-4 py-2.5 text-xs font-semibold text-fg-body transition-colors duration-200 hover:bg-accent-surface hover:text-accent-strong"
						>
							<HelpCircle size={16} className="shrink-0 text-accent" />
							<span>{t("apps.guides")}</span>
							<ArrowRight size={14} aria-hidden="true" className="ml-auto text-fg-muted rtl:rotate-180" />
						</a>
					)}
				</div>
			)}
		</div>
	);
}
