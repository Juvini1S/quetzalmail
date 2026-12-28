import { applyMailboxSignatureHtml, htmlToPlainText } from "./rich-text-utils";

const ATTACHMENT_MENTION_PATTERNS = [
	// Spanish
	/\b(?:te\s+adjunto|les\s+adjunto|le\s+adjunto|adjuntando|adjunt[ée]|va\s+adjunt[oa]|env[ií]o\s+adjunt[oa]|archivos?\s+adjuntos?|documentos?\s+adjuntos?|en\s+el\s+adjunto|adjunto\s+(?:el|la|los|las|un|una|este|esta|mi|mis|comprobante|factura|pdf|documento|archivo|reporte|contrato|cv))\b/i,
	// English
	/\b(?:see\s+attached|find\s+attached|i(?:'ve|\s+have)?\s+attached|attaching|attachments?|is\s+attached|are\s+attached|attached\s+(?:is|are|herewith|file|files|document|pdf|invoice|receipt|report|resume|cv))\b/i,
	// Portuguese
	/\b(?:em\s+anexo|segue\s+anexo|anexado|arquivo\s+anexo)\b/i,
	// French
	/\b(?:ci-joint|pi[èe]ces?\s+jointes?)\b/i,
	// German
	/\b(?:im\s+anhang|angeh[äa]ngt|anbei\s+sende)\b/i,
	// Italian
	/\b(?:in\s+allegato|allegat[oi]\s+(?:il|la|i|le|un|una))\b/i,
];

function stripBlockquotes(html: string): string {
	return html.replace(/<blockquote\b[^>]*>[\s\S]*?<\/blockquote>/gi, " ");
}

/**
 * Returns true when the outgoing subject or body mentions an attachment,
 * ignoring quoted replies and the mailbox signature.
 */
export function detectForgottenAttachment(
	subject: string,
	html: string,
	signature?: string | null,
): boolean {
	let bodyText = htmlToPlainText(stripBlockquotes(html)).trim();
	const signatureText = htmlToPlainText(applyMailboxSignatureHtml("", "", signature)).trim();
	if (signatureText && bodyText.endsWith(signatureText)) {
		bodyText = bodyText.slice(0, bodyText.length - signatureText.length).trim();
	}
	const combined = `${subject.trim()}\n${bodyText}`.trim();
	if (!combined) return false;
	return ATTACHMENT_MENTION_PATTERNS.some((pattern) => pattern.test(combined));
}

function extensionForMime(type: string): string {
	const normalized = type.toLowerCase();
	if (normalized === "image/jpeg" || normalized === "image/jpg") return "jpg";
	if (normalized === "image/webp") return "webp";
	if (normalized === "image/gif") return "gif";
	if (normalized === "application/pdf") return "pdf";
	return "png";
}

function formatScreenshotTimestamp(date: Date): string {
	const pad = (n: number) => String(n).padStart(2, "0");
	return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

/**
 * Extracts pasted files/screenshots from a ClipboardEvent's DataTransfer,
 * giving unnamed clipboard screenshots a clean timestamped filename.
 */
export function extractPastedFiles(
	clipboardData: DataTransfer | null | undefined,
	now = new Date(),
): File[] {
	if (!clipboardData) return [];
	const rawFiles: File[] = [];

	if (clipboardData.items && clipboardData.items.length > 0) {
		for (const item of Array.from(clipboardData.items)) {
			if (item.kind === "file") {
				const file = item.getAsFile();
				if (file) rawFiles.push(file);
			}
		}
	} else if (clipboardData.files && clipboardData.files.length > 0) {
		rawFiles.push(...Array.from(clipboardData.files));
	}

	const stamp = formatScreenshotTimestamp(now);
	return rawFiles.map((file, index) => {
		const hasMeaningfulName = file.name && !/^image\.(png|jpe?g|webp|gif)$/i.test(file.name);
		if (hasMeaningfulName) return file;
		const ext = extensionForMime(file.type || "image/png");
		const suffix = rawFiles.length > 1 ? `-${index + 1}` : "";
		return new File([file], `screenshot-${stamp}${suffix}.${ext}`, {
			type: file.type || "image/png",
			lastModified: file.lastModified || now.getTime(),
		});
	});
}
