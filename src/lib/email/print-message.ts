"use client";

import { prepareReaderEmailHtml } from "@/lib/remote-images/reader";

export type PrintableAttachment = {
	filename: string;
	size?: number | null;
};

export type PrintableMessageLabels = {
	from: string;
	to: string;
	cc: string;
	date: string;
	attachments: string;
	noSubject: string;
};

export type PrintableMessageInput = {
	appName: string;
	subject?: string | null;
	from?: string | null;
	to?: string | null;
	cc?: string | null;
	date?: string | null;
	bodyHtml?: string | null;
	bodyText?: string | null;
	attachments?: PrintableAttachment[];
	dir?: string;
	lang?: string;
	labels: PrintableMessageLabels;
};

function escapeHtml(value: string): string {
	return value
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#39;");
}

function formatAttachmentBytes(size?: number | null): string {
	if (typeof size !== "number" || !Number.isFinite(size) || size <= 0) return "";
	if (size < 1024) return `${size} B`;
	if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
	return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Builds a clean, self-contained, light-paper HTML document ready for browser
 * printing or "Save as PDF". HTML bodies pass through the same DOMPurify-backed
 * reader sanitizer used on screen so scripts and unsafe markup never execute.
 */
export function buildPrintableMessageHtml(input: PrintableMessageInput): string {
	const subject = input.subject?.trim() || input.labels.noSubject;
	const dir = input.dir === "rtl" ? "rtl" : "ltr";
	const lang = input.lang?.trim() || "en";

	let bodyMarkup = "";
	let extraRootStyles = "";
	if (input.bodyHtml?.trim()) {
		const proxyRemote =
			typeof document === "undefined" ||
			document.documentElement.dataset.remoteImageProxy !== "disabled";
		const prepared = prepareReaderEmailHtml(input.bodyHtml, {
			reader: true,
			allowRemote: true,
			proxyRemote,
		});
		bodyMarkup = prepared.html;
		extraRootStyles = `${prepared.rootTag}, ${prepared.bodyTag} { display: block; color: #171717; background: #ffffff; }`;
	} else if (input.bodyText) {
		bodyMarkup = `<pre class="qm-print-plain">${escapeHtml(input.bodyText)}</pre>`;
	}

	const metaRows: string[] = [];
	if (input.from?.trim()) {
		metaRows.push(`<tr><th>${escapeHtml(input.labels.from)}</th><td>${escapeHtml(input.from.trim())}</td></tr>`);
	}
	if (input.to?.trim()) {
		metaRows.push(`<tr><th>${escapeHtml(input.labels.to)}</th><td>${escapeHtml(input.to.trim())}</td></tr>`);
	}
	if (input.cc?.trim()) {
		metaRows.push(`<tr><th>${escapeHtml(input.labels.cc)}</th><td>${escapeHtml(input.cc.trim())}</td></tr>`);
	}
	if (input.date?.trim()) {
		metaRows.push(`<tr><th>${escapeHtml(input.labels.date)}</th><td>${escapeHtml(input.date.trim())}</td></tr>`);
	}

	const attachments = (input.attachments ?? []).filter((item) => item.filename?.trim());
	const attachmentsSection = attachments.length > 0
		? `<section class="qm-print-attachments">
			<h2>${escapeHtml(input.labels.attachments)}</h2>
			<ul>${attachments.map((item) => {
				const sizeText = formatAttachmentBytes(item.size);
				return `<li><span class="qm-att-name">${escapeHtml(item.filename)}</span>${sizeText ? `<span class="qm-att-size">${escapeHtml(sizeText)}</span>` : ""}</li>`;
			}).join("")}</ul>
		</section>`
		: "";

	return `<!DOCTYPE html>
<html lang="${escapeHtml(lang)}" dir="${dir}">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(subject)} — ${escapeHtml(input.appName)}</title>
<style>
@page { margin: 16mm; }
* { box-sizing: border-box; }
html, body {
	margin: 0;
	padding: 0;
	background: #ffffff;
	color: #171717;
	font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
	font-size: 13.5px;
	line-height: 1.55;
	color-scheme: light;
	-webkit-print-color-adjust: exact;
	print-color-adjust: exact;
}
.qm-print-page {
	max-width: 780px;
	margin: 0 auto;
	padding: 8px 4px;
}
.qm-print-brand {
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding-bottom: 10px;
	margin-bottom: 16px;
	border-bottom: 2px solid #059669;
	font-size: 12px;
	font-weight: 600;
	color: #047857;
	letter-spacing: 0.01em;
}
.qm-print-subject {
	margin: 0 0 14px 0;
	font-size: 20px;
	line-height: 1.3;
	font-weight: 600;
	color: #171717;
	word-break: break-word;
}
.qm-print-meta {
	width: 100%;
	border-collapse: collapse;
	margin-bottom: 18px;
	padding: 10px 12px;
	background: #fafafa;
	border: 1px solid #e5e5e5;
	border-radius: 10px;
	display: block;
}
.qm-print-meta tbody { display: table; width: 100%; }
.qm-print-meta th {
	text-align: start;
	vertical-align: top;
	white-space: nowrap;
	padding: 3px 12px 3px 0;
	font-size: 12px;
	font-weight: 600;
	color: #525252;
	width: 1%;
}
.qm-print-meta td {
	padding: 3px 0;
	font-size: 12.5px;
	color: #171717;
	word-break: break-word;
}
.qm-print-body {
	overflow-wrap: break-word;
	word-break: break-word;
}
.qm-print-body img { max-width: 100%; height: auto; }
.qm-print-body table { max-width: 100%; }
.qm-print-body a { color: #047857; }
.qm-print-plain {
	margin: 0;
	white-space: pre-wrap;
	font-family: inherit;
	font-size: 13.5px;
	line-height: 1.6;
}
.qm-print-attachments {
	margin-top: 22px;
	padding-top: 12px;
	border-top: 1px solid #e5e5e5;
	page-break-inside: avoid;
}
.qm-print-attachments h2 {
	margin: 0 0 8px 0;
	font-size: 12px;
	font-weight: 600;
	text-transform: uppercase;
	letter-spacing: 0.04em;
	color: #525252;
}
.qm-print-attachments ul {
	list-style: none;
	margin: 0;
	padding: 0;
	display: flex;
	flex-wrap: wrap;
	gap: 6px;
}
.qm-print-attachments li {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	padding: 4px 10px;
	border: 1px solid #e5e5e5;
	border-radius: 999px;
	background: #fafafa;
	font-size: 12px;
}
.qm-att-name { font-weight: 500; color: #171717; }
.qm-att-size { color: #737373; font-size: 11px; }
${extraRootStyles}
</style>
</head>
<body>
<main class="qm-print-page">
	<header class="qm-print-brand">
		<span>${escapeHtml(input.appName)}</span>
	</header>
	<h1 class="qm-print-subject">${escapeHtml(subject)}</h1>
	${metaRows.length > 0 ? `<table class="qm-print-meta"><tbody>${metaRows.join("")}</tbody></table>` : ""}
	<div class="qm-print-body">${bodyMarkup}</div>
	${attachmentsSection}
</main>
</body>
</html>`;
}

/**
 * Renders the message inside a hidden same-origin iframe and opens the browser
 * Print / Save as PDF dialog without disturbing the current layout or theme.
 */
export function printMessage(input: PrintableMessageInput): void {
	if (typeof window === "undefined" || typeof document === "undefined") return;

	const html = buildPrintableMessageHtml({
		...input,
		dir: input.dir ?? document.documentElement.dir ?? "ltr",
		lang: input.lang ?? document.documentElement.lang ?? "en",
	});

	const frame = document.createElement("iframe");
	frame.setAttribute("aria-hidden", "true");
	frame.style.position = "fixed";
	frame.style.right = "0";
	frame.style.bottom = "0";
	frame.style.width = "0";
	frame.style.height = "0";
	frame.style.border = "0";
	frame.style.visibility = "hidden";

	let cleaned = false;
	const cleanup = () => {
		if (cleaned) return;
		cleaned = true;
		frame.remove();
	};

	const fallbackTimer = window.setTimeout(cleanup, 60_000);
	const finish = () => {
		window.clearTimeout(fallbackTimer);
		window.setTimeout(cleanup, 250);
	};

	frame.onload = () => {
		const win = frame.contentWindow;
		if (!win) {
			finish();
			return;
		}
		win.addEventListener("afterprint", finish, { once: true });
		// Give images/fonts a brief tick to finish layout before opening the print dialog.
		window.setTimeout(() => {
			try {
				win.focus();
				win.print();
			} catch {
				finish();
			}
		}, 120);
	};

	frame.srcdoc = html;
	document.body.appendChild(frame);
}
