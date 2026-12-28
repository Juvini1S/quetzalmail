"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Search } from "@/components/icons";
import { useLanguage } from "@/components/language-provider";
import { cn } from "@/lib/utils";
import {
	filterEmojis,
	readRecentEmojis,
	rememberRecentEmoji,
	type EmojiCategoryId,
} from "./emoji-data";

const CATEGORIES: ReadonlyArray<{ id: EmojiCategoryId; icon: string; labelKey: "editor.emoji.recent" | "editor.emoji.smileys" | "editor.emoji.gestures" | "editor.emoji.work" | "editor.emoji.objects" | "editor.emoji.symbols" }> = [
	{ id: "recent", icon: "🕒", labelKey: "editor.emoji.recent" },
	{ id: "smileys", icon: "😀", labelKey: "editor.emoji.smileys" },
	{ id: "gestures", icon: "👍", labelKey: "editor.emoji.gestures" },
	{ id: "work", icon: "💼", labelKey: "editor.emoji.work" },
	{ id: "objects", icon: "🎉", labelKey: "editor.emoji.objects" },
	{ id: "symbols", icon: "✅", labelKey: "editor.emoji.symbols" },
];

export function EmojiPickerPopover({
	onSelect,
	onClose,
}: {
	onSelect: (emoji: string) => void;
	onClose: () => void;
}) {
	const { t } = useLanguage();
	const [recents, setRecents] = useState<string[]>(() => readRecentEmojis());
	const [category, setCategory] = useState<EmojiCategoryId>(() => (readRecentEmojis().length > 0 ? "recent" : "smileys"));
	const [query, setQuery] = useState("");
	const rootRef = useRef<HTMLDivElement | null>(null);
	const searchRef = useRef<HTMLInputElement | null>(null);

	useEffect(() => {
		searchRef.current?.focus();
	}, []);

	useEffect(() => {
		const onPointerDown = (event: MouseEvent) => {
			if (!rootRef.current?.contains(event.target as Node)) onClose();
		};
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape") {
				event.stopPropagation();
				onClose();
			}
		};
		document.addEventListener("mousedown", onPointerDown);
		document.addEventListener("keydown", onKeyDown);
		return () => {
			document.removeEventListener("mousedown", onPointerDown);
			document.removeEventListener("keydown", onKeyDown);
		};
	}, [onClose]);

	const visibleEmojis = useMemo(
		() => filterEmojis(query, category, recents),
		[query, category, recents],
	);

	return (
		<div
			ref={rootRef}
			role="dialog"
			aria-label={t("editor.insertEmoji")}
			className="absolute bottom-full left-2 z-30 mb-1.5 w-72 overflow-hidden rounded-2xl border border-line bg-surface shadow-xl"
		>
			<div className="flex items-center gap-2 border-b border-line-subtle px-3 py-2">
				<Search className="h-3.5 w-3.5 shrink-0 text-fg-subtle" aria-hidden="true" />
				<input
					ref={searchRef}
					type="text"
					value={query}
					onChange={(event) => setQuery(event.target.value)}
					placeholder={t("editor.emoji.search")}
					aria-label={t("editor.emoji.search")}
					className="w-full bg-transparent text-xs text-fg placeholder:text-fg-subtle outline-none"
				/>
			</div>
			{!query.trim() && (
				<div role="tablist" aria-label={t("editor.insertEmoji")} className="flex items-center justify-between border-b border-line-subtle bg-surface-subtle px-1.5 py-1">
					{CATEGORIES.map((cat) => {
						const disabled = cat.id === "recent" && recents.length === 0;
						const active = category === cat.id;
						return (
							<button
								key={cat.id}
								type="button"
								role="tab"
								disabled={disabled}
								aria-selected={active}
								aria-label={t(cat.labelKey)}
								title={t(cat.labelKey)}
								onClick={() => setCategory(cat.id)}
								className={cn(
									"flex h-7 flex-1 items-center justify-center rounded-lg text-sm transition-colors",
									active ? "bg-accent-surface ring-1 ring-accent-selected" : "hover:bg-surface-muted",
									disabled && "cursor-not-allowed opacity-35",
								)}
							>
								<span aria-hidden="true">{cat.icon}</span>
							</button>
						);
					})}
				</div>
			)}
			<div className="grid max-h-48 grid-cols-8 gap-0.5 overflow-y-auto p-2">
				{visibleEmojis.length === 0 ? (
					<p className="col-span-8 py-6 text-center text-xs text-fg-muted">{t("editor.emoji.empty")}</p>
				) : (
					visibleEmojis.map((emoji) => (
						<button
							key={emoji}
							type="button"
							onMouseDown={(event) => event.preventDefault()}
							onClick={() => {
								setRecents(rememberRecentEmoji(emoji));
								onSelect(emoji);
								onClose();
							}}
							className="flex h-8 w-8 items-center justify-center rounded-lg text-base transition-colors hover:bg-surface-muted"
						>
							{emoji}
						</button>
					))
				)}
			</div>
		</div>
	);
}
