"use client";

import { useState } from "react";
import { useBranding } from "@/components/branding-provider";
import { LanguageSelector } from "@/components/language-selector";
import { ThemeToggle } from "@/components/theme-toggle";
import type { AuthShellProps } from "./types";

export function AuthShell({
	icon: Icon,
	title,
	description,
	children,
	footer,
	steps,
}: AuthShellProps) {
	const branding = useBranding();
	const [iconUrl, setIconUrl] = useState(branding.iconUrl);
	const [iconFailed, setIconFailed] = useState(false);
	const [brandingIconUrl, setBrandingIconUrl] = useState(branding.iconUrl);

	// Start over with the new icon whenever the branding icon changes.
	if (brandingIconUrl !== branding.iconUrl) {
		setBrandingIconUrl(branding.iconUrl);
		setIconUrl(branding.iconUrl);
		setIconFailed(false);
	}

	return (
		<div className="min-h-dvh bg-canvas pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] text-fg sm:px-6 sm:py-6 lg:flex lg:items-center lg:px-10 lg:py-10">
			<main className="mx-auto grid min-h-dvh w-full max-w-4xl grid-rows-[auto_1fr] overflow-hidden bg-surface shadow-sm sm:min-h-0 sm:grid-rows-none sm:rounded-4xl sm:border sm:border-line lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
				<section className="flex flex-col p-7 sm:p-10 lg:p-14">
					<div className="flex items-center justify-between gap-2">
						<div className="flex min-w-0 items-center gap-2.5">
							<span className="flex shrink-0 items-center justify-center overflow-hidden">
								{iconFailed ? (
									<Icon className="h-8 w-8 text-accent" />
								) : (
									<img
										src={iconUrl}
										onError={() => {
											if (iconUrl !== "/icon-96.png") setIconUrl("/icon-96.png");
											else setIconFailed(true);
										}}
										alt=""
										className="h-8 w-8 object-contain"
									/>
								)}
							</span>
							<span className="truncate text-base font-semibold text-fg">
								{branding.appName}
							</span>
						</div>
						<div className="lg:hidden">
							<ThemeToggle />
						</div>
					</div>

					<div className="mt-10 sm:mt-6 lg:mt-8">
						<h1 className="max-w-md text-3xl font-medium leading-tight tracking-tight text-fg sm:text-4xl">
							{title}
						</h1>
						{description && (
							<p className="mt-5 max-w-md text-base leading-7 text-fg-secondary">
								{description}
							</p>
						)}
					</div>

					<div className="mt-auto hidden items-center gap-2 pt-8 lg:flex">
						<LanguageSelector variant="text" />
						<ThemeToggle />
					</div>
				</section>

				<section className="flex min-w-0 flex-col justify-start px-7 pb-[max(1.75rem,env(safe-area-inset-bottom))] pt-0 sm:justify-center sm:p-10 lg:p-14">
					{steps && (
						<div className="mb-7 flex flex-wrap gap-2 text-xs font-semibold">
							{steps.map((step, index) => (
								<span key={step.label} className="flex items-center gap-2">
									<span
										className={
											step.active ? "text-accent-strong" : "text-fg-muted"
										}
									>
										{index + 1} {step.label}
									</span>
									{index < steps.length - 1 && (
										<span className="text-line-strong">/</span>
									)}
								</span>
							))}
						</div>
					)}
					<div className="w-full">{children}</div>
					{footer && (
						<div className="mt-8 text-sm font-medium text-accent-strong">
							{footer}
						</div>
					)}
					<div className="mt-auto pt-8 lg:hidden">
						<LanguageSelector variant="text" />
					</div>
				</section>
			</main>
		</div>
	);
}
