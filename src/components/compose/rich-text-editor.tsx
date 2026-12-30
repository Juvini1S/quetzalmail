"use client";

import { useEffect, useRef, useState } from "react";
import type { ClipboardEvent, KeyboardEvent } from "react";
import {
	Bold,
	Italic,
	Link2,
	List,
	ListOrdered,
	Quote,
	RemoveFormatting,
	Smile,
	Strikethrough,
	Underline,
} from "@/components/icons";
import { useLanguage } from "@/components/language-provider";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { EmailHtmlRenderer } from "@/components/messages/email-html-renderer";
import { sanitizeEmailHtml, sanitizeEditorHtml } from "@/lib/email/html";
import { EmojiPickerPopover } from "./emoji-picker";
import { extractPastedFiles } from "./forgotten-attachment";
import { textToHtml } from "./rich-text-utils";
import type { ComposeTemplate } from "./template-types";
import type { RichTextEditorProps, ToolbarCommand } from "./rich-text-editor-types";
import { authFetch } from "@/lib/auth/client";

const COMMANDS: ToolbarCommand[] = [
	{ command: "bold", labelKey: "editor.bold", icon: Bold },
	{ command: "italic", labelKey: "editor.italic", icon: Italic },
	{ command: "underline", labelKey: "editor.underline", icon: Underline },
	{ command: "strikeThrough", labelKey: "editor.strikethrough", icon: Strikethrough },
	{ command: "insertUnorderedList", labelKey: "editor.bulletedList", icon: List },
	{ command: "insertOrderedList", labelKey: "editor.numberedList", icon: ListOrdered },
	{ command: "formatBlock", labelKey: "editor.quote", icon: Quote, value: "blockquote" },
];

/**
 * A small HTML editor built on contentEditable. It stays deliberately light:
 * inline styles, lists, quotes and links, with pasted content flattened to
 * text so a message never carries another site's markup.
 */
export function RichTextEditor({
	id,
	value,
	onChange,
	quotedHtml,
	disabled,
	placeholder,
	className,
	editableClassName,
	toolbarVisible = true,
	toolbarClassName,
	toolbarStart,
	toolbarEnd,
	footerContent,
	bodyEndContent,
	onPasteFiles,
	onApplyTemplate,
}: RichTextEditorProps) {
	const { t } = useLanguage();
	const editorRef = useRef<HTMLDivElement | null>(null);
	const [active, setActive] = useState<Record<string, boolean>>({});
	const [linkOpen, setLinkOpen] = useState(false);
	const [linkUrl, setLinkUrl] = useState("");
	const [emojiOpen, setEmojiOpen] = useState(false);
	const [showQuoted, setShowQuoted] = useState(false);
	const [slashQuery, setSlashQuery] = useState<string | null>(null);
	const [slashIndex, setSlashIndex] = useState(0);
	const [templates, setTemplates] = useState<ComposeTemplate[] | null>(null);
	const savedRange = useRef<Range | null>(null);
	const lastEmitted = useRef<string | null>(null);

	// Keep the DOM in step with the value without resetting the caret on every keystroke.
	useEffect(() => {
		const element = editorRef.current;
		if (!element) return;
		if (lastEmitted.current !== null && value === lastEmitted.current) return;
		const safeValue = sanitizeEditorHtml(value);
		if (element.innerHTML !== safeValue) element.innerHTML = safeValue;
		lastEmitted.current = null;
	}, [value]);

	useEffect(() => {
		function refresh() {
			const element = editorRef.current;
			if (!element || !element.contains(document.activeElement)) return;
			const next: Record<string, boolean> = {};
			for (const item of COMMANDS) {
				if (item.command === "formatBlock") {
					next[item.command] = document.queryCommandValue("formatBlock").toLowerCase() === "blockquote";
				} else {
					next[item.command] = document.queryCommandState(item.command);
				}
			}
			setActive(next);
		}
		document.addEventListener("selectionchange", refresh);
		return () => document.removeEventListener("selectionchange", refresh);
	}, []);

	function emit() {
		// Export validated original resource addresses, never the blocked preview placeholders.
		const output = sanitizeEmailHtml(editorRef.current?.innerHTML ?? "", { forOutgoing: true }) ?? "";
		lastEmitted.current = output;
		onChange(output);
	}

	function run(command: string, commandValue?: string) {
		editorRef.current?.focus();
		if (command === "formatBlock" && active.formatBlock) {
			document.execCommand("formatBlock", false, "div");
		} else {
			document.execCommand(command, false, commandValue);
		}
		emit();
	}

	function openLink() {
		const selection = window.getSelection();
		savedRange.current = selection && selection.rangeCount > 0 ? selection.getRangeAt(0).cloneRange() : null;
		setEmojiOpen(false);
		setLinkUrl("");
		setLinkOpen(true);
	}

	function toggleEmojiPicker() {
		const selection = window.getSelection();
		if (selection && selection.rangeCount > 0 && editorRef.current?.contains(selection.anchorNode)) {
			savedRange.current = selection.getRangeAt(0).cloneRange();
		} else {
			savedRange.current = null;
		}
		setLinkOpen(false);
		setEmojiOpen((open) => !open);
	}

	function insertEmoji(emoji: string) {
		const element = editorRef.current;
		if (!element) return;
		element.focus();
		const selection = window.getSelection();
		if (savedRange.current && selection) {
			selection.removeAllRanges();
			selection.addRange(savedRange.current);
		}
		document.execCommand("insertText", false, emoji);
		emit();
	}

	function applyLink() {
		const url = linkUrl.trim();
		setLinkOpen(false);
		if (!url) return;
		const href = /^(https?:|mailto:)/i.test(url) ? url : `https://${url}`;
		editorRef.current?.focus();
		const selection = window.getSelection();
		if (savedRange.current && selection) {
			selection.removeAllRanges();
			selection.addRange(savedRange.current);
		}
		if (selection && selection.isCollapsed) {
			// The URL field is untrusted text: build the anchor with DOM APIs so it is never parsed as HTML.
			const anchor = document.createElement("a");
			anchor.setAttribute("href", href);
			anchor.textContent = href;
			document.execCommand("insertHTML", false, anchor.outerHTML);
		} else {
			document.execCommand("createLink", false, href);
		}
		emit();
	}

	function onPaste(event: ClipboardEvent<HTMLDivElement>) {
		if (onPasteFiles && !disabled) {
			const pastedFiles = extractPastedFiles(event.clipboardData);
			if (pastedFiles.length > 0) {
				event.preventDefault();
				onPasteFiles(pastedFiles);
				return;
			}
		}
		event.preventDefault();
		const text = event.clipboardData.getData("text/plain");
		document.execCommand("insertText", false, text);
	}

	function detectSlashTrigger() {
		if (!onApplyTemplate || disabled) {
			if (slashQuery !== null) setSlashQuery(null);
			return;
		}
		const sel = window.getSelection();
		if (!sel || !sel.isCollapsed || sel.rangeCount === 0) {
			if (slashQuery !== null) setSlashQuery(null);
			return;
		}
		const node = sel.anchorNode;
		if (!node || node.nodeType !== Node.TEXT_NODE) {
			if (slashQuery !== null) setSlashQuery(null);
			return;
		}
		const before = (node.textContent ?? "").slice(0, sel.anchorOffset);
		const match = /(?:^|\s)\/([^\s/]{0,30})$/.exec(before);
		if (!match) {
			if (slashQuery !== null) setSlashQuery(null);
			return;
		}
		const q = match[1].toLowerCase();
		setSlashQuery(q);
		setSlashIndex(0);
		if (templates === null) {
			setTemplates([]);
			void authFetch("/api/templates", { cache: "no-store" })
				.then(async (res) => {
					if (res.ok) setTemplates(((await res.json()) as { templates: ComposeTemplate[] }).templates ?? []);
				})
				.catch(() => {});
		}
	}

	function handleEditorInput() {
		emit();
		detectSlashTrigger();
	}

	const filteredTemplates = slashQuery === null || !templates
		? []
		: templates.filter((item) => {
			if (!slashQuery) return true;
			const hay = `${item.subject ?? ""} ${item.textBody ?? ""}`.toLowerCase();
			return hay.includes(slashQuery);
		}).slice(0, 6);

	function insertSlashTemplate(template: ComposeTemplate) {
		const sel = window.getSelection();
		if (sel && sel.isCollapsed && sel.rangeCount > 0 && sel.anchorNode?.nodeType === Node.TEXT_NODE) {
			const node = sel.anchorNode;
			const offset = sel.anchorOffset;
			const text = node.textContent ?? "";
			const before = text.slice(0, offset);
			const match = /\/[^\s/]{0,30}$/.exec(before);
			if (match) {
				const range = document.createRange();
				range.setStart(node, offset - match[0].length);
				range.setEnd(node, offset);
				sel.removeAllRanges();
				sel.addRange(range);
				document.execCommand("delete", false);
			}
		}
		const templateHtml = template.htmlBody ?? textToHtml(template.textBody ?? "");
		const safe = sanitizeEditorHtml(templateHtml);
		document.execCommand("insertHTML", false, safe);
		emit();
		onApplyTemplate?.({ title: template.subject ?? "", html: "" });
		setSlashQuery(null);
	}

	function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
		if (slashQuery !== null && filteredTemplates.length > 0) {
			if (event.key === "ArrowDown") {
				event.preventDefault();
				setSlashIndex((i) => (i + 1) % filteredTemplates.length);
				return;
			}
			if (event.key === "ArrowUp") {
				event.preventDefault();
				setSlashIndex((i) => (i - 1 + filteredTemplates.length) % filteredTemplates.length);
				return;
			}
			if (event.key === "Enter" || event.key === "Tab") {
				event.preventDefault();
				const chosen = filteredTemplates[slashIndex] ?? filteredTemplates[0];
				if (chosen) insertSlashTemplate(chosen);
				return;
			}
			if (event.key === "Escape") {
				event.preventDefault();
				setSlashQuery(null);
				return;
			}
		}
		if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
			event.preventDefault();
			openLink();
		}
	}

	const formatButtons = (
		<>
		{COMMANDS.map((item) => (
			<Tooltip key={item.command} label={t(item.labelKey)}>
				<button
					type="button"
					aria-label={t(item.labelKey)}
					aria-pressed={!!active[item.command]}
					disabled={disabled}
					onMouseDown={(event) => event.preventDefault()}
					onClick={() => run(item.command, item.value)}
					className={cn(
						"rounded-md p-1.5 text-fg-muted hover:bg-surface-muted hover:text-fg",
						active[item.command] && "bg-surface-strong text-fg",
					)}
				>
					<item.icon className="h-4 w-4" />
				</button>
			</Tooltip>
		))}
		<Tooltip label={t("editor.insertLinkHint")}>
			<button
				type="button"
				aria-label={t("editor.insertLink")}
				disabled={disabled}
				onMouseDown={(event) => event.preventDefault()}
				onClick={openLink}
				className="rounded-md p-1.5 text-fg-muted hover:bg-surface-muted hover:text-fg"
			>
				<Link2 className="h-4 w-4" />
			</button>
		</Tooltip>
		<Tooltip label={t("editor.insertEmoji")}>
			<button
				type="button"
				aria-label={t("editor.insertEmoji")}
				aria-expanded={emojiOpen}
				disabled={disabled}
				onMouseDown={(event) => event.preventDefault()}
				onClick={toggleEmojiPicker}
				className={cn(
					"rounded-md p-1.5 text-fg-muted hover:bg-surface-muted hover:text-fg",
					emojiOpen && "bg-surface-strong text-fg",
				)}
			>
				<Smile className="h-4 w-4" />
			</button>
		</Tooltip>
		<Tooltip label={t("editor.clearFormatting")}>
			<button
				type="button"
				aria-label={t("editor.clearFormatting")}
				disabled={disabled}
				onMouseDown={(event) => event.preventDefault()}
				onClick={() => run("removeFormat")}
				className="rounded-md p-1.5 text-fg-muted hover:bg-surface-muted hover:text-fg"
			>
				<RemoveFormatting className="h-4 w-4" />
			</button>
		</Tooltip>
		</>
	);

	return (
		<div className={cn("flex min-h-0 flex-1 flex-col", className)}>
			<div className={cn("sticky top-0 z-10 flex shrink-0 items-center gap-0.5 overflow-x-auto bg-surface px-2 py-1 md:hidden", !toolbarVisible && "hidden")}>{formatButtons}</div>
			<div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto">
				<div
					ref={editorRef}
					id={id}
					role="textbox"
					aria-multiline="true"
					aria-label={t("editor.messageBody")}
					contentEditable={!disabled}
					suppressContentEditableWarning
					data-placeholder={placeholder}
					onInput={handleEditorInput}
					onBlur={() => { emit(); window.setTimeout(() => setSlashQuery(null), 150); }}
					onPaste={onPaste}
					onKeyDown={onKeyDown}
					className={cn(
						"email-body max-w-none px-4 py-3 text-sm text-fg outline-none",
						"min-h-32 grow shrink-0 empty:before:pointer-events-none empty:before:text-fg-subtle empty:before:content-[attr(data-placeholder)]",
						disabled && "cursor-not-allowed opacity-60",
						editableClassName,
					)}
				/>
				{quotedHtml && (
					<div className="shrink-0 px-4 pb-3">
						<button
							type="button"
							onClick={() => setShowQuoted((open) => !open)}
							aria-expanded={showQuoted}
							aria-label={showQuoted ? t("editor.hideQuoted") : t("editor.showQuoted")}
							className="rounded-full border border-line bg-surface-muted px-2 text-xs leading-5 text-fg-muted hover:bg-surface-strong"
							title={showQuoted ? t("editor.hideQuoted") : t("editor.showQuoted")}
						>
							•••
						</button>
						{showQuoted && (
							<EmailHtmlRenderer className="mt-2" html={quotedHtml} preserveLeadingQuote />
						)}
					</div>
				)}
				{bodyEndContent}
			</div>
			{footerContent}
			<div
				inert={!toolbarVisible}
				className="relative grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none"
				style={{ gridTemplateRows: toolbarVisible ? "1fr" : "0fr" }}
			>
				<div className="min-h-0 overflow-hidden">
					<div className={cn("relative flex items-center gap-0.5 max-md:gap-2 border-t border-line-subtle px-4 py-3 max-md:border-t-0", toolbarClassName)}>
						{toolbarStart}
						<div className="contents max-md:hidden">{formatButtons}</div>
						{toolbarEnd}
					</div>
				</div>
				{slashQuery !== null && filteredTemplates.length > 0 && (
					<div
						role="listbox"
						aria-label={t("template.menu")}
						className="absolute bottom-full left-4 z-20 mb-1 w-72 overflow-hidden rounded-xl border border-line bg-surface p-1 shadow-lg"
					>
						<div className="px-2.5 py-1 text-xs font-medium text-fg-muted">
							/{slashQuery || t("template.slashHint")}
						</div>
						{filteredTemplates.map((item, idx) => (
							<button
								key={item.id}
								type="button"
								role="option"
								aria-selected={idx === slashIndex}
								onMouseDown={(e) => { e.preventDefault(); insertSlashTemplate(item); }}
								className={cn(
									"flex w-full flex-col rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors",
									idx === slashIndex ? "bg-accent-surface text-accent-strong" : "text-fg hover:bg-surface-muted",
								)}
							>
								<span className="truncate font-medium">{item.subject || t("template.untitled")}</span>
								{item.textBody && <span className="truncate text-fg-muted">{item.textBody.slice(0, 70)}</span>}
							</button>
						))}
					</div>
				)}
				{linkOpen && toolbarVisible && (
					<div
						className="absolute bottom-full left-2 z-10 mb-1 flex items-center gap-2 rounded-lg border border-line bg-surface p-2 shadow-lg"
					>
						<input
							autoFocus
							value={linkUrl}
							onChange={(event) => setLinkUrl(event.target.value)}
							onKeyDown={(event) => {
								if (event.key === "Enter") {
									event.preventDefault();
									applyLink();
								}
								if (event.key === "Escape") setLinkOpen(false);
							}}
							placeholder="https://example.com"
							aria-label={t("editor.insertLink")}
							className="h-8 w-64 rounded-md border border-line bg-surface px-2 text-sm text-fg placeholder:text-fg-subtle outline-none focus:border-primary"
						/>
						<button type="button" onClick={applyLink} className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-on-fill hover:bg-primary-hover">
							{t("editor.apply")}
						</button>
					</div>
				)}
				{emojiOpen && toolbarVisible && (
					<EmojiPickerPopover
						onSelect={insertEmoji}
						onClose={() => setEmojiOpen(false)}
					/>
				)}
			</div>
		</div>
	);
}
