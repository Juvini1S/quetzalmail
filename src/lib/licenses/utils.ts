import type { LicenseApiResponse, LicensePlan, LicenseState } from "./types";
import { LICENSE_PRODUCT_IDS } from "./constants";

export async function hashLicenseKey(licenseKey: string): Promise<string> {
	const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(licenseKey));
	return Array.from(new Uint8Array(digest))
		.map((byte) => byte.toString(16).padStart(2, "0"))
		.join("");
}

export function parseFeatures(value: string): string[] {
	try {
		const parsed = JSON.parse(value);
		return Array.isArray(parsed) ? parsed.filter((feature): feature is string => typeof feature === "string") : [];
	} catch {
		return [];
	}
}

export function parseLicenseApiResponse(value: unknown): LicenseApiResponse {
	if (!value || typeof value !== "object") throw new Error("License server returned an invalid license response");
	const response = value as Record<string, unknown>;
	const states: LicenseState[] = ["active", "invalid", "expired", "deactivated"];

	if (typeof response.valid !== "boolean" || !states.includes(response.state as LicenseState)) {
		throw new Error("License server returned an invalid license response");
	}

	return {
		valid: response.valid,
		state: response.state as LicenseApiResponse["state"],
		instanceId: typeof response.instanceId === "string" ? response.instanceId : undefined,
		productId: typeof response.productId === "string" ? response.productId : undefined,
		plan: typeof response.plan === "string" ? response.plan : undefined,
		features: Array.isArray(response.features)
			? response.features.filter((feature): feature is string => typeof feature === "string")
			: undefined,
		seatLimit: response.seatLimit === null ? null : typeof response.seatLimit === "number" && Number.isInteger(response.seatLimit) && response.seatLimit >= 0 ? response.seatLimit : undefined,
	};
}

export function normalizeLicensePlan(productId: string | undefined, plan: string | undefined): LicensePlan | null {
	if (productId) {
		if (productId === LICENSE_PRODUCT_IDS.pro) return "pro";
		if (productId === LICENSE_PRODUCT_IDS.team) return "team";
		return null;
	}

	const normalized = plan?.trim().toLowerCase();
	return normalized === "pro" || normalized === "team" ? normalized : null;
}

function normalizeOrigin(value: string | undefined | null): string | null {
	const raw = value?.trim();
	if (!raw) return null;
	try {
		const parsed = new URL(raw);
		if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
		return parsed.origin;
	} catch {
		return null;
	}
}

function firstHeaderValue(value: string | null): string | null {
	const first = value?.split(",")[0]?.trim();
	return first || null;
}

/** Resolves the public origin configured via `APP_URL` (`env.APP_URL` or `process.env.APP_URL`). */
export function resolveConfiguredInstanceUrl(env?: Pick<CloudflareEnv, "APP_URL">): string | null {
	return normalizeOrigin(env?.APP_URL) ?? normalizeOrigin(typeof process !== "undefined" ? process.env.APP_URL : undefined);
}

/**
 * Resolves the installation's public origin for license activation and validation:
 * 1. `APP_URL` (`env.APP_URL` or `process.env.APP_URL`)
 * 2. `x-forwarded-proto` + `x-forwarded-host`
 * 3. `new URL(request.url).origin`
 */
export function resolveLicenseInstanceUrl(request: Request, env?: Pick<CloudflareEnv, "APP_URL">): string {
	const configured = resolveConfiguredInstanceUrl(env);
	if (configured) return configured;

	const forwardedHost = firstHeaderValue(request.headers.get("x-forwarded-host"));
	if (forwardedHost) {
		const rawProto = firstHeaderValue(request.headers.get("x-forwarded-proto"))?.toLowerCase();
		const fallbackProto = new URL(request.url).protocol.replace(/:$/, "");
		const proto = rawProto === "http" || rawProto === "https" ? rawProto : fallbackProto || "https";
		const forwardedOrigin = normalizeOrigin(`${proto}://${forwardedHost}`);
		if (forwardedOrigin) return forwardedOrigin;
	}

	return new URL(request.url).origin;
}