"use client";

import { useLanguage } from "@/components/language-provider";
import { Moon, Sun } from "@/components/icons";
import { confirmDestructive } from "@/components/ui/confirm-dialog";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { prepareReaderEmailHtml } from "@/lib/remote-images/reader";
import { collapseQuotedEmailHtml } from "@/lib/email/reader/quote-collapse-utils";
import { analyzeEmailLink, isLinkTrackingStripEnabled, stripLinkTrackingParams } from "@/lib/email/link-safety";
import { READER_FONT_SIZE_PX, useReaderFontSize } from "./use-reader-font-size";

const BASE_STYLE = `
:host { display:block; min-width:0; isolation:isolate; contain:paint; }
:host(.mf-dark) { filter:invert(1) hue-rotate(180deg); }
:host(.mf-dark) img, :host(.mf-dark) video, :host(.mf-dark) picture { filter:invert(1) hue-rotate(180deg); }
.email-quote-toggle { margin-top:1.4em; }
.email-quote-toggle > summary { cursor:pointer; list-style:none; width:26px; border-radius:20px; background:#ececec; text-align:center; }
.email-quote-toggle > summary::-webkit-details-marker { display:none; }
.email-quote-toggle > summary::before { content:'•••'; }
.email-quote-content { display:flow-root; }
:host(.mf-dense) p { margin-top:0; }
`;

function subscribeDarkTheme(onStoreChange: () => void): () => void {
	if (typeof document === "undefined") return () => {};
	const observer = new MutationObserver(onStoreChange);
	observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
	return () => observer.disconnect();
}

function getDarkThemeSnapshot(): boolean {
	if (typeof document === "undefined") return false;
	return document.documentElement.classList.contains("dark");
}

function getDarkThemeServerSnapshot(): boolean {
	return false;
}

export function EmailHtmlRenderer({ html, className, dense = false, preserveLeadingQuote = false, autoAllowRemote = false, onAllowRemote }: {
	html: string; className?: string;
	/** Tighter block spacing for short internal text such as notes. */
	dense?: boolean;
	preserveLeadingQuote?: boolean;
	/** Load remote content without a click; the reader can still block it. */
	autoAllowRemote?: boolean;
	/** Called when the reader chooses to load remote content. */
	onAllowRemote?: () => void;
}) {
	const { t } = useLanguage();
	const quoteToggleLabel = t("message.quote.toggle");
	const host = useRef<HTMLDivElement>(null);
	const [choice, setChoice] = useState<{ source: string; allow: boolean } | null>(null);
	const [lightPaperChoice, setLightPaperChoice] = useState<{ source: string; lightPaper: boolean } | null>(null);
	const [hasRemote, setHasRemote] = useState(false);
	const [readerFontSize] = useReaderFontSize();
	const fontSizePx = dense ? 14 : READER_FONT_SIZE_PX[readerFontSize];
	const isDarkMode = useSyncExternalStore(subscribeDarkTheme, getDarkThemeSnapshot, getDarkThemeServerSnapshot);
	const allowRemote = choice?.source === html ? choice.allow : autoAllowRemote;
	const forceLightPaper = isDarkMode && !dense && lightPaperChoice?.source === html && lightPaperChoice.lightPaper;

	// Mail is authored for white paper. Under the dark theme it is inverted
	// (images inverted back) unless the user chooses light paper for this message.
	useEffect(() => {
		host.current?.classList.toggle("mf-dark", isDarkMode && !forceLightPaper);
	}, [isDarkMode, forceLightPaper]);
	useEffect(() => {
		if (!host.current) return;
		host.current.dir = document.documentElement.dir || "ltr";
		const root = host.current.shadowRoot ?? host.current.attachShadow({ mode: "open" });
		const prepared = prepareReaderEmailHtml(html, {
			reader: true,
			allowRemote,
			proxyRemote: document.documentElement.dataset.remoteImageProxy !== "disabled",
		});
		setHasRemote(prepared.hasRemote);
		const base = document.createElement("style");
		base.textContent = `${BASE_STYLE}\n${prepared.rootTag} { display:block; font:${fontSizePx}px/1.55 Arial,sans-serif; color:#202124; background:#fff; color-scheme:light; }\n${prepared.bodyTag} { display:block; }\n:host(.mf-dark) ${prepared.rootTag} { background:transparent; }\n:host(.mf-dense) ${prepared.rootTag} { background:transparent; }`;
		const content = document.createElement("template");
		content.innerHTML = collapseQuotedEmailHtml(prepared.html, preserveLeadingQuote, quoteToggleLabel) ?? "";
		root.replaceChildren(base, content.content);
		const mailBody = root.querySelector(prepared.bodyTag);
		// An LTR scroller cannot reach left-side overflow from an RTL email.
		if (mailBody) host.current.dir = window.getComputedStyle(mailBody).direction;
		// Intercept fragment navigation, anti-phishing link verification, and optional tracking param cleanup.
		const navigate = (event: Event) => {
			const target = event.target as Element | null;
			const anchor = target?.closest("a[href]");
			const href = anchor?.getAttribute("href");
			if (!href) return;
			if (href.startsWith("#")) {
				event.preventDefault();
				try {
					const id = decodeURIComponent(href.slice(1));
					const destination = root.getElementById(id) ?? Array.from(root.querySelectorAll("a[name]")).find(node => node.getAttribute("name") === id);
					destination?.scrollIntoView({ block: "start" });
				} catch { /* Ignore malformed fragments. */ }
				return;
			}

			const analysis = analyzeEmailLink(href, anchor?.textContent ?? "");
			if (!analysis.safe) {
				event.preventDefault();
				if (analysis.reason === "unsafe_protocol") return;
				const reasonMessage = analysis.reason === "domain_mismatch"
					? t("message.linkGuard.mismatch", { claimed: analysis.claimedHost ?? "", actual: analysis.actualHost })
					: analysis.reason === "punycode"
						? t("message.linkGuard.punycode", { actual: analysis.actualHost })
						: analysis.reason === "embedded_credentials"
							? t("message.linkGuard.credentials", { actual: analysis.actualHost })
							: t("message.linkGuard.ipHost", { actual: analysis.actualHost });
				const destinationUrl = isLinkTrackingStripEnabled()
					? stripLinkTrackingParams(analysis.href).cleanedUrl
					: analysis.href;
				void confirmDestructive({
					title: t("message.linkGuard.title"),
					message: `${reasonMessage}\n\n${destinationUrl}`,
					confirmLabel: t("message.linkGuard.openAnyway"),
					cancelLabel: t("common.cancel"),
				}).then((confirmed) => {
					if (confirmed) window.open(destinationUrl, "_blank", "noopener,noreferrer");
				});
				return;
			}

			if (isLinkTrackingStripEnabled()) {
				const stripped = stripLinkTrackingParams(href);
				if (stripped.strippedCount > 0) {
					event.preventDefault();
					window.open(stripped.cleanedUrl, "_blank", "noopener,noreferrer");
				}
			}
		};
		root.addEventListener("click", navigate);
		return () => root.removeEventListener("click", navigate);
	}, [html, allowRemote, preserveLeadingQuote, quoteToggleLabel, fontSizePx, t]);

	const showRemoteButton = hasRemote && !allowRemote;
	const showPaperToggle = isDarkMode && !dense;

	return <div className={`min-w-0 max-w-full ${className ?? ""}`}>
		{(showRemoteButton || showPaperToggle) && <div className="mb-2 flex flex-wrap items-center justify-end gap-1.5">
			{showRemoteButton && <button type="button" aria-pressed={allowRemote} className="rounded-full border border-line bg-surface-subtle px-2.5 py-1 text-xs font-medium text-accent-strong transition-colors hover:bg-accent-surface"
				onClick={() => {
					if (!allowRemote) onAllowRemote?.();
					setChoice({ source: html, allow: !allowRemote });
				}}>
				{t("message.allowRemote")}
			</button>}
			{showPaperToggle && <button
				type="button"
				aria-pressed={forceLightPaper}
				onClick={() => setLightPaperChoice({ source: html, lightPaper: !forceLightPaper })}
				className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-subtle px-2.5 py-1 text-xs font-medium text-fg-secondary transition-colors hover:bg-surface-muted hover:text-fg"
			>
				{forceLightPaper ? <Moon size={13} aria-hidden="true" /> : <Sun size={13} aria-hidden="true" />}
				<span>{forceLightPaper ? t("message.viewDarkMode") : t("message.viewLightPaper")}</span>
			</button>}
		</div>}
		<div
			className={forceLightPaper ? "max-w-full overflow-x-auto rounded-xl border border-line bg-[#ffffff] p-4" : `max-w-full overflow-x-auto${dense ? " mf-dense" : ""}`}
			ref={host}
		/>
	</div>;
}
