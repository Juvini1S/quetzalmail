"use client";

import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Search } from "@/components/icons";
import { Input } from "@/components/ui/input";
import type { HeaderSearchProps } from "./header-search-types";

// The header search shared by every layout. On phones it is an icon beside the menu button
// until tapped, then covers the header at full width; the wrapper still fills the row so
// whatever follows it stays pushed to the right.
export function HeaderSearch({ value, onChange, label, placeholder, onSubmit, trailing, inputProps, mobileEnd, keepExpanded, panel }: HeaderSearchProps) {
	const [expanded, setExpanded] = useState(false);
	const inputRef = useRef<HTMLInputElement>(null);
	const isExpanded = expanded || Boolean(keepExpanded);

	useEffect(() => {
		if (expanded) inputRef.current?.focus();
	}, [expanded]);

	return (
		<div className={clsx("relative flex min-w-0 flex-1 items-center", mobileEnd && !isExpanded && "max-md:min-w-10 max-md:justify-end")}>
			<button
				type="button"
				onClick={() => setExpanded(true)}
				aria-label={label}
				className={clsx("flex h-10 w-10 shrink-0 items-center justify-center rounded-full hover:bg-neutral-200 md:hidden", value ? "bg-emerald-100 text-emerald-700" : "text-neutral-600", isExpanded && "hidden")}
			>
				<Search className="h-5 w-5" />
			</button>
			<form
				role="search"
				onSubmit={(event) => { event.preventDefault(); onSubmit?.(); }}
				className={clsx("h-12 min-w-0 flex-1 items-center gap-2.5 rounded-full bg-neutral-100 px-4 text-neutral-600 focus-within:ring-2 focus-within:ring-emerald-500/30 transition-all md:flex", isExpanded ? "flex max-md:fixed max-md:inset-x-2 max-md:top-2 max-md:z-[60] max-md:shadow-md" : "max-md:hidden")}
			>
				<Search className="h-5 w-5 shrink-0" />
				<Input
					ref={inputRef}
					{...inputProps}
					onBlur={() => {
						if (!keepExpanded) setExpanded(false);
					}}
					value={value}
					onChange={(event) => onChange(event.target.value)}
					aria-label={label}
					placeholder={placeholder ?? label}
					className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-neutral-800 outline-none! shadow-none! border-none! placeholder:text-neutral-500"
				/>
				{trailing}
			</form>
			{panel}
		</div>
	);
}
