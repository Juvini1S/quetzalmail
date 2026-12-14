"use client";

import { applyTheme, saveThemePreference } from "./theme-utils";

export function ThemeToggle() {
	function handleToggle() {
		const isDark = document.documentElement.classList.contains("dark");
		const next = isDark ? "light" : "dark";
		saveThemePreference(next);
		applyTheme(next);
	}

	return (
		<button
			type="button"
			onClick={handleToggle}
			aria-label="Cambiar tema claro u oscuro"
			title="Cambiar tema claro u oscuro"
			className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-fg-secondary transition-colors hover:bg-surface-strong md:h-10 md:w-10"
		>
			{/* Sol: visible en modo oscuro */}
			<svg
				className="hidden h-5 w-5 dark:block"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				strokeWidth="2"
				strokeLinecap="round"
				strokeLinejoin="round"
				aria-hidden="true"
			>
				<circle cx="12" cy="12" r="4" />
				<path d="M12 2v2" />
				<path d="M12 20v2" />
				<path d="m4.93 4.93 1.41 1.41" />
				<path d="m17.66 17.66 1.41 1.41" />
				<path d="M2 12h2" />
				<path d="M20 12h2" />
				<path d="m6.34 17.66-1.41 1.41" />
				<path d="m19.07 4.93-1.41 1.41" />
			</svg>
			{/* Luna: visible en modo claro */}
			<svg
				className="block h-5 w-5 dark:hidden"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				strokeWidth="2"
				strokeLinecap="round"
				strokeLinejoin="round"
				aria-hidden="true"
			>
				<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
			</svg>
		</button>
	);
}
