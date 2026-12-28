"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useBranding } from "@/components/branding-provider";
import { useLanguage } from "@/components/language-provider";
import { useOptionalSelectedMailbox } from "@/components/mailbox-provider";
import { useMessageCounts } from "@/hooks/use-message-counts";
import { stripAccountPrefix } from "@/lib/auth/account-path";
import { formatTabTitleWithUnread, getRouteTitleKey } from "./route-title-utils";

function applyFaviconUnreadDot(hasUnread: boolean, originalHrefRef: { current: string | null }) {
	if (typeof document === "undefined") return;
	const link = document.querySelector<HTMLLinkElement>('link[rel="icon"], link[rel="shortcut icon"]');
	if (!link) return;

	if (!originalHrefRef.current) {
		originalHrefRef.current = link.getAttribute("href");
	}
	const originalHref = originalHrefRef.current;
	if (!originalHref) return;

	if (!hasUnread) {
		if (link.getAttribute("href") !== originalHref) {
			link.setAttribute("href", originalHref);
		}
		return;
	}

	const img = new Image();
	img.crossOrigin = "anonymous";
	img.onload = () => {
		try {
			const size = 32;
			const canvas = document.createElement("canvas");
			canvas.width = size;
			canvas.height = size;
			const ctx = canvas.getContext("2d");
			if (!ctx) return;
			ctx.drawImage(img, 0, 0, size, size);

			const accent =
				getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#10b981";
			ctx.beginPath();
			ctx.arc(size - 7, 7, 6.5, 0, Math.PI * 2);
			ctx.fillStyle = "#ffffff";
			ctx.fill();
			ctx.beginPath();
			ctx.arc(size - 7, 7, 4.8, 0, Math.PI * 2);
			ctx.fillStyle = accent;
			ctx.fill();

			link.setAttribute("href", canvas.toDataURL("image/png"));
		} catch {
			// Tainted canvas or unsupported browser — keep original icon safely.
		}
	};
	img.src = originalHref;
}

export function RouteTitle() {
	const pathname = usePathname();
	const { t } = useLanguage();
	const { appName } = useBranding();
	const mailboxCtx = useOptionalSelectedMailbox();
	const { counts } = useMessageCounts(mailboxCtx?.selectedMailbox?.id ?? null, Boolean(mailboxCtx));
	const unread = mailboxCtx ? counts.folders.inbox.unread : 0;
	const key = getRouteTitleKey(stripAccountPrefix(pathname));
	const routeTitle = key ? `${t(key)} - ${appName}` : null;
	const originalFaviconRef = useRef<string | null>(null);

	useEffect(() => {
		const baseTitle = routeTitle ?? (document.title || appName);
		const formatted = formatTabTitleWithUnread(baseTitle, unread);
		if (formatted && document.title !== formatted) {
			document.title = formatted;
		}
	}, [routeTitle, appName, unread, pathname]);

	useEffect(() => {
		applyFaviconUnreadDot(unread > 0, originalFaviconRef);
	}, [unread]);

	useEffect(() => {
		const ref = originalFaviconRef;
		return () => applyFaviconUnreadDot(false, ref);
	}, []);

	return null;
}
