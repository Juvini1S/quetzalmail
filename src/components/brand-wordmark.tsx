export function BrandWordmark({ name, className = "" }: { name: string; className?: string }) {
	if (name.toLowerCase() !== "quetzalmail") {
		return <span className={className}>{name}</span>;
	}
	return (
		<span className={`tracking-tight ${className}`}>
			<span className="font-semibold">Quetzal</span>
			<span className="font-normal text-neutral-500">Mail</span>
		</span>
	);
}
