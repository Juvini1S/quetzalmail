"use client";

import { useEffect, useRef, useState } from "react";
import { Settings2, X } from "@mailflare/plugin-sdk/host/components/icons";
import { useLanguage } from "@mailflare/plugin-sdk/host/components/language-provider";
import { HeaderSearch } from "@mailflare/plugin-sdk/host/components/header-search";
import { useMailSearch } from "@mailflare/plugin-sdk/host/components/mail-search/mail-search-context";
import { useShortcuts } from "@mailflare/plugin-sdk/host/components/shortcuts";
import { Tooltip } from "@mailflare/plugin-sdk/host/design-system";
import { countActiveMailSearchFilters } from "./mail-search-filter-utils";
import { MailSearchFiltersPanel } from "./mail-search-filters";

const SEARCH_DEBOUNCE_MS = 250;

export function MailSearchInput({ mobileEnd }: { mobileEnd?: boolean }) {
	const { t } = useLanguage();
	const { query, setQuery } = useMailSearch();
	const [input, setInput] = useState(query);
	const [prevQuery, setPrevQuery] = useState(query);
	if (query !== prevQuery) {
		setPrevQuery(query);
		setInput(query);
	}
	const [filtersOpen, setFiltersOpen] = useState(false);
	const filterButtonRef = useRef<HTMLButtonElement>(null);
	const { openCommandPalette, shortcutsEnabled, shortcutsPreferenceLoading } = useShortcuts();
	const showShortcutHints = shortcutsEnabled && !shortcutsPreferenceLoading;
	const activeFilterCount = countActiveMailSearchFilters(input);

	useEffect(() => {
		const delay = input.trim() ? SEARCH_DEBOUNCE_MS : 0;
		const timer = window.setTimeout(() => setQuery(input.trim() ? input : ""), delay);
		return () => window.clearTimeout(timer);
	}, [input, setQuery]);

	function applyFilterQuery(nextQuery: string) {
		setInput(nextQuery);
		setQuery(nextQuery.trim() ? nextQuery : "");
	}

	return (
		<HeaderSearch
			value={input}
			onChange={setInput}
			label={t("search.mail")}
			mobileEnd={mobileEnd}
			keepExpanded={filtersOpen}
			placeholder={showShortcutHints ? t("search.mailHint") : t("search.mail")}
			inputProps={{ "data-mail-search-input": "" }}
			trailing={(
				<div className="flex shrink-0 items-center gap-1">
					{input ? (
						<button
							type="button"
							onMouseDown={(event) => event.preventDefault()}
							onClick={() => {
								setInput("");
								setQuery("");
							}}
							className="rounded-full p-1 text-neutral-500 hover:bg-emerald-100 hover:text-neutral-800"
							aria-label={t("search.clear")}
						>
							<X className="h-4 w-4" />
						</button>
					) : showShortcutHints ? (
						<button
							type="button"
							onClick={openCommandPalette}
							className="hidden sm:flex items-center gap-1 px-2 py-0.5 text-xs font-medium text-neutral-500 bg-white/70 hover:bg-white border border-neutral-200/80 rounded-md shadow-2xs transition-colors"
							title={t("search.openPalette")}
						>
							<span className="text-[11px] font-mono">Ctrl+K</span>
						</button>
					) : null}
					<Tooltip label={t("search.filters.open")}>
						<button
							ref={filterButtonRef}
							type="button"
							onMouseDown={(event) => event.preventDefault()}
							onClick={() => setFiltersOpen((open) => !open)}
							aria-label={t("search.filters.open")}
							aria-expanded={filtersOpen}
							aria-haspopup="dialog"
							className={
								activeFilterCount > 0 || filtersOpen
									? "relative flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 transition-colors hover:bg-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300"
									: "relative flex h-8 w-8 items-center justify-center rounded-full text-neutral-500 transition-colors hover:bg-neutral-200/70 hover:text-neutral-800"
							}
						>
							<Settings2 className="h-4 w-4" />
							{activeFilterCount > 0 && (
								<span
									aria-hidden="true"
									className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-600 px-1 text-[10px] font-semibold leading-none text-white"
								>
									{activeFilterCount}
								</span>
							)}
						</button>
					</Tooltip>
				</div>
			)}
			panel={filtersOpen ? (
				<MailSearchFiltersPanel
					query={input}
					onApply={applyFilterQuery}
					onClose={() => setFiltersOpen(false)}
					triggerRef={filterButtonRef}
				/>
			) : null}
		/>
	);
}
