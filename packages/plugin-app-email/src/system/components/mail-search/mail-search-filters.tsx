"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "@mailflare/plugin-sdk/host/components/icons";
import { useLanguage } from "@mailflare/plugin-sdk/host/components/language-provider";
import { Button, Checkbox, Input, Label, Select } from "@mailflare/plugin-sdk/host/design-system";
import {
	buildMailSearchQuery,
	EMPTY_MAIL_SEARCH_FILTERS,
	parseMailSearchFilters,
	type MailSearchFilters,
	type MailSearchReadFilter,
} from "./mail-search-filter-utils";

type MailSearchFiltersPanelProps = {
	query: string;
	onApply: (nextQuery: string) => void;
	onClose: () => void;
	triggerRef: React.RefObject<HTMLButtonElement | null>;
};

export function MailSearchFiltersPanel({ query, onApply, onClose, triggerRef }: MailSearchFiltersPanelProps) {
	const { t } = useLanguage();
	const panelRef = useRef<HTMLDivElement>(null);
	const fromInputRef = useRef<HTMLInputElement>(null);
	const [filters, setFilters] = useState<MailSearchFilters>(() => parseMailSearchFilters(query));

	useEffect(() => {
		fromInputRef.current?.focus();
	}, []);

	useEffect(() => {
		function handlePointerDown(event: MouseEvent) {
			const target = event.target as Node | null;
			if (!target) return;
			if (panelRef.current?.contains(target)) return;
			if (triggerRef.current?.contains(target)) return;
			onClose();
		}
		function handleKeyDown(event: KeyboardEvent) {
			if (event.key === "Escape") {
				event.preventDefault();
				onClose();
			}
		}
		document.addEventListener("mousedown", handlePointerDown);
		document.addEventListener("keydown", handleKeyDown);
		return () => {
			document.removeEventListener("mousedown", handlePointerDown);
			document.removeEventListener("keydown", handleKeyDown);
		};
	}, [onClose, triggerRef]);

	function update<K extends keyof MailSearchFilters>(key: K, value: MailSearchFilters[K]) {
		setFilters((current) => ({ ...current, [key]: value }));
	}

	function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		onApply(buildMailSearchQuery(filters));
		onClose();
	}

	function handleReset() {
		setFilters({ ...EMPTY_MAIL_SEARCH_FILTERS });
		onApply("");
	}

	const hasAnyValue = Boolean(
		filters.from
		|| filters.to
		|| filters.subject
		|| filters.includes
		|| filters.excludes
		|| filters.hasAttachment
		|| filters.starred
		|| filters.read !== "any"
		|| filters.after
		|| filters.before
		|| filters.extra,
	);

	return (
		<div
			ref={panelRef}
			role="dialog"
			aria-label={t("search.filters.title")}
			className="absolute inset-x-0 top-full z-[70] mt-2 min-w-[min(32rem,calc(100vw-1rem))] max-w-[calc(100vw-1rem)] max-h-[calc(100dvh-5.5rem)] overflow-y-auto rounded-2xl border border-line bg-surface p-4 text-fg shadow-xl max-md:fixed max-md:inset-x-2 max-md:top-[3.75rem] max-md:mt-0 max-md:min-w-0"
		>
			<div className="mb-3 flex items-center justify-between gap-2">
				<h2 className="text-sm font-semibold text-fg">{t("search.filters.title")}</h2>
				<button
					type="button"
					onClick={onClose}
					aria-label={t("navigation.close")}
					className="rounded-full p-1 text-fg-muted hover:bg-surface-hover hover:text-fg"
				>
					<X className="h-4 w-4" />
				</button>
			</div>

			<form onSubmit={handleSubmit} className="space-y-3">
				<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
					<div className="space-y-1">
						<Label htmlFor="mail-filter-from" className="text-xs text-fg-secondary">{t("search.filters.from")}</Label>
						<Input
							ref={fromInputRef}
							id="mail-filter-from"
							value={filters.from}
							onChange={(event) => update("from", event.target.value)}
							placeholder={t("search.filters.fromPlaceholder")}
							className="h-9 text-sm"
						/>
					</div>
					<div className="space-y-1">
						<Label htmlFor="mail-filter-to" className="text-xs text-fg-secondary">{t("search.filters.to")}</Label>
						<Input
							id="mail-filter-to"
							value={filters.to}
							onChange={(event) => update("to", event.target.value)}
							placeholder={t("search.filters.toPlaceholder")}
							className="h-9 text-sm"
						/>
					</div>
				</div>

				<div className="space-y-1">
					<Label htmlFor="mail-filter-subject" className="text-xs text-fg-secondary">{t("search.filters.subject")}</Label>
					<Input
						id="mail-filter-subject"
						value={filters.subject}
						onChange={(event) => update("subject", event.target.value)}
						placeholder={t("search.filters.subjectPlaceholder")}
						className="h-9 text-sm"
					/>
				</div>

				<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
					<div className="space-y-1">
						<Label htmlFor="mail-filter-includes" className="text-xs text-fg-secondary">{t("search.filters.includes")}</Label>
						<Input
							id="mail-filter-includes"
							value={filters.includes}
							onChange={(event) => update("includes", event.target.value)}
							placeholder={t("search.filters.includesPlaceholder")}
							className="h-9 text-sm"
						/>
					</div>
					<div className="space-y-1">
						<Label htmlFor="mail-filter-excludes" className="text-xs text-fg-secondary">{t("search.filters.excludes")}</Label>
						<Input
							id="mail-filter-excludes"
							value={filters.excludes}
							onChange={(event) => update("excludes", event.target.value)}
							placeholder={t("search.filters.excludesPlaceholder")}
							className="h-9 text-sm"
						/>
					</div>
				</div>

				<div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
					<div className="space-y-1">
						<Label htmlFor="mail-filter-after" className="text-xs text-fg-secondary">{t("search.filters.dateAfter")}</Label>
						<Input
							id="mail-filter-after"
							type="date"
							value={filters.after}
							onChange={(event) => update("after", event.target.value)}
							className="h-9 text-sm"
						/>
					</div>
					<div className="space-y-1">
						<Label htmlFor="mail-filter-before" className="text-xs text-fg-secondary">{t("search.filters.dateBefore")}</Label>
						<Input
							id="mail-filter-before"
							type="date"
							value={filters.before}
							onChange={(event) => update("before", event.target.value)}
							className="h-9 text-sm"
						/>
					</div>
					<div className="space-y-1">
						<Label htmlFor="mail-filter-status" className="text-xs text-fg-secondary">{t("search.filters.status")}</Label>
						<Select
							id="mail-filter-status"
							value={filters.read}
							onChange={(event) => update("read", event.target.value as MailSearchReadFilter)}
							className="h-9 text-sm"
						>
							<option value="any">{t("search.filters.statusAny")}</option>
							<option value="unread">{t("search.filters.statusUnread")}</option>
							<option value="read">{t("search.filters.statusRead")}</option>
						</Select>
					</div>
				</div>

				<div className="flex flex-wrap items-center gap-5 pt-1">
					<label className="inline-flex cursor-pointer items-center gap-2 text-sm text-fg">
						<Checkbox
							checked={filters.hasAttachment}
							onChange={(event) => update("hasAttachment", event.target.checked)}
						/>
						<span>{t("search.filters.hasAttachment")}</span>
					</label>
					<label className="inline-flex cursor-pointer items-center gap-2 text-sm text-fg">
						<Checkbox
							checked={filters.starred}
							onChange={(event) => update("starred", event.target.checked)}
						/>
						<span>{t("search.filters.starred")}</span>
					</label>
				</div>

				<div className="flex items-center justify-between gap-2 border-t border-line pt-3">
					<Button type="button" variant="ghost" size="sm" onClick={handleReset} disabled={!hasAnyValue}>
						{t("search.filters.clear")}
					</Button>
					<Button type="submit" size="sm">
						{t("search.filters.apply")}
					</Button>
				</div>
			</form>
		</div>
	);
}
