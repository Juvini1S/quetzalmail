import { defaultTranslator, type Translator } from "@/lib/i18n/utils";
import { Sparkles, Star, Users } from "@/components/icons";
import type { LicensePlan } from "./types";
import { authFetch } from "@/lib/auth/client";
import { formatUserDate } from "@/lib/time/utils";
import { LICENSE_STATUS_CHANGED_EVENT } from "@/lib/licenses/constants";
import type { ActivatableLicensePlan, LicenseAction, LicenseResponse } from "./types";

export const LICENSE_PLANS: LicensePlan[] = [
	{
		name: "Pro",
		price: 50,
		originalPrice: 60,
		periodKey: "licenses.perYear",
		descriptionKey: "licenses.pro.description",
		featureKeys: ["licenses.pro.feature1", "licenses.pro.feature2"],
		icon: Sparkles,
		checkoutUrl: "https://licenses.quetzalmail.com/buy?plan=pro&billing=yearly&currency=USD",
	},
	{
		name: "Team",
		price: 250,
		originalPrice: 300,
		periodKey: "licenses.perYear",
		descriptionKey: "licenses.team.description",
		featureKeys: [
			"licenses.team.feature1",
			"licenses.team.feature2",
			"licenses.team.feature3",
		],
		icon: Users,
		checkoutUrl: "https://licenses.quetzalmail.com/buy?plan=team&billing=yearly&currency=USD",
	},
	{
		name: "Team Lifetime",
		nameKey: "licenses.lifetime.name",
		price: 300,
		originalPrice: 499,
		periodKey: "licenses.oneTime",
		badgeKey: "licenses.launchOffer",
		featured: true,
		descriptionKey: "licenses.lifetime.description",
		featureKeys: [
			"licenses.lifetime.feature1",
			"licenses.lifetime.feature2",
			"licenses.lifetime.feature3",
		],
		icon: Star,
		checkoutUrl: "https://licenses.quetzalmail.com/buy?plan=team&billing=lifetime&currency=USD",
	},
];

export function withCheckoutLang(url: string, locale: string): string {
	const lang = locale.toLowerCase().startsWith("es") ? "es" : "en";
	return `${url}&lang=${lang}`;
}

export async function loadLicenseStatus(): Promise<NonNullable<LicenseResponse["license"]>> {
	const response = await authFetch("/api/licenses");
	const data = (await response.json()) as LicenseResponse;
	if (!response.ok || !data.license) throw new Error(data.error ?? defaultTranslator("licenses.loadFailed"));
	return data.license;
}

export async function runLicenseAction(
	action: LicenseAction,
	licenseKey: string,
	plan?: ActivatableLicensePlan,
): Promise<NonNullable<LicenseResponse["license"]>> {
	const response = await authFetch(`/api/licenses/${action}`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ licenseKey, ...(plan ? { plan } : {}) }),
	});
	const data = (await response.json()) as LicenseResponse;
	if (!response.ok || !data.license) throw new Error(data.error ?? defaultTranslator("licenses.requestFailed"));
	window.dispatchEvent(new Event(LICENSE_STATUS_CHANGED_EVENT));
	return data.license;
}

export function formatLicensePlan(plan: string, t: Translator = defaultTranslator): string {
	return plan === "team" ? "Team" : plan === "pro" ? "Pro" : t("licenses.communityPlan");
}

export function formatLicenseDate(value: Date | string | null): string | null {
	if (!value) return null;
	return formatUserDate(value, { dateStyle: "medium", timeStyle: "short" });
}
