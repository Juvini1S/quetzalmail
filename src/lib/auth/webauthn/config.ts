import { getBranding } from "@/lib/branding/service";
import { WebAuthnOriginError } from "./errors";
import { isLocalhostHost, resolveWebAuthnOriginUrl } from "./origin-utils";

export { resolveWebAuthnOriginUrl };

export type WebAuthnConfig = {
	origin: string;
	rpID: string;
	rpName: string;
};

/**
 * Credentials are bound to one RP ID and origin. APP_URL is the canonical
 * public origin; without it, reverse-proxy forwarded headers and then the
 * request origin are used. Refuse a non-local HTTP origin because browsers
 * reject WebAuthn there anyway.
 */
export async function getWebAuthnConfig(env: CloudflareEnv, request: Request): Promise<WebAuthnConfig> {
	const url = resolveWebAuthnOriginUrl(env, request);
	if (url.protocol !== "https:" && !isLocalhostHost(url.hostname)) {
		throw new WebAuthnOriginError();
	}
	const { appName } = await getBranding(env);
	return { origin: url.origin, rpID: url.hostname, rpName: appName };
}

/** Where mailed links and admin recovery links should point. */
export function getPublicOrigin(env: CloudflareEnv, request: Request): string {
	return resolveWebAuthnOriginUrl(env, request).origin;
}
