import { getRequestLocale, getServerTranslator } from "@/lib/i18n/server";
import { Check, ExternalLink } from "@/components/icons";
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/design-system";
import { LicenseActivation } from "./license-activation";
import { LICENSE_PLANS, withCheckoutLang } from "./utils";

export default async function LicensesPage() {
	const [locale, t] = await Promise.all([getRequestLocale(), getServerTranslator()]);
	return (
		<div className="space-y-6">
			<div>
				<h1 className="text-2xl md:text-3xl font-medium text-fg">{t("licenses.title")}</h1>
				<p className="mt-2 text-sm text-fg-muted">
					{t("licenses.description")}
				</p>
			</div>
			<LicenseActivation>
				<div className="grid gap-4 lg:grid-cols-3">
					{LICENSE_PLANS.map((plan) => {
						const Icon = plan.icon;
						const label = plan.nameKey ? t(plan.nameKey) : plan.name;
						const href = withCheckoutLang(plan.checkoutUrl, locale);
						return (
							<Card
								key={plan.name}
								className={`flex flex-col rounded-3xl bg-surface p-6 ${
									plan.featured
										? "border border-accent/40 shadow-sm ring-1 ring-accent/20"
										: "border border-line"
								}`}
							>
								<CardHeader className="space-y-4 py-0">
									<div className="flex items-center justify-between gap-2">
										<span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent-selected text-accent-strong">
											<Icon className="h-5 w-5" />
										</span>
										{plan.badgeKey && (
											<Badge variant="success">{t(plan.badgeKey)}</Badge>
										)}
									</div>
									<div>
										<CardTitle className="text-fg">{label}</CardTitle>
										<div className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1">
											<p className="flex items-start text-fg">
												<span className="mt-1.5 text-sm font-semibold text-fg-muted">$</span>
												<span className="text-5xl font-bold tracking-tight">{plan.price}</span>
											</p>
											<span className="text-sm font-medium text-fg-muted">{t(plan.periodKey)}</span>
											{plan.originalPrice && (
												<span className="ml-auto text-sm text-fg-muted line-through opacity-70">
													${plan.originalPrice}
												</span>
											)}
										</div>
									</div>
									<CardDescription className="text-fg-secondary">{t(plan.descriptionKey)}</CardDescription>
								</CardHeader>
								<CardContent className="flex min-h-0 flex-1 flex-col space-y-3 pt-6">
									{plan.featureKeys.map((feature) => (
										<p
											key={feature}
											className="flex gap-2 text-sm text-fg-body"
										>
											<Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
											{t(feature)}
										</p>
									))}
									<span className="flex-1" />
									{plan.featured ? (
										<a
											href={href}
											target="_blank"
											rel="noopener noreferrer"
											className="qm-upgrade-pill mt-4 w-full gap-2 py-3"
										>
											<span className="inline-flex items-center gap-2">
												{t("licenses.get", { plan: label })}
												<ExternalLink className="h-3.5 w-3.5" />
											</span>
										</a>
									) : (
										<Button asChild variant="outline" className="mt-4 w-full">
											<a
												href={href}
												target="_blank"
												rel="noopener noreferrer"
											>
												{t("licenses.get", { plan: label })}
												<ExternalLink className="h-4 w-4" />
											</a>
										</Button>
									)}
								</CardContent>
							</Card>
						);
					})}
				</div>
			</LicenseActivation>
		</div>
	);
}
