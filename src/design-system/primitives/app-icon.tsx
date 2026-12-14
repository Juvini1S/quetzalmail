import { cn } from "@/lib/utils";

function darkVariant(src: string): string | null {
	const match = /^(\/app-icons\/[^.?#]+)(\.[a-z0-9]+)$/i.exec(src);
	return match ? `${match[1]}-dark${match[2]}` : null;
}

/**
 * An app's icon image. Decorative: put the app's name next to it.
 * Automatically swaps to the `-dark` asset in dark mode for bundled `/app-icons/` assets.
 *
 * @example
 * <AppIcon src="/app-icons/app-email.png" />
 */
export function AppIcon({ src, className }: { src: string; className?: string }) {
	const darkSrc = darkVariant(src);
	const classes = cn("size-16 md:size-20 object-contain", className);
	if (!darkSrc) return <img src={src} alt="" className={classes} />;
	return (
		<>
			<img src={src} alt="" className={cn(classes, "dark:hidden")} />
			<img src={darkSrc} alt="" className={cn(classes, "hidden dark:block")} />
		</>
	);
}
