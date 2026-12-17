import type { ReactNode } from "react";

export type HeaderSearchProps = {
	value: string;
	onChange: (value: string) => void;
	label: string;
	placeholder?: string;
	onSubmit?: () => void;
	trailing?: ReactNode;
	inputProps?: Record<string, string>;
	// On phones, park the collapsed search icon at the right end of the header.
	mobileEnd?: boolean;
	// Keep the mobile search bar expanded while an anchored panel (such as search filters) is open.
	keepExpanded?: boolean;
	// Optional dropdown panel rendered beside the search form (never nested inside the form).
	panel?: ReactNode;
};
