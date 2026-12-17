export function isLocalhostHost(hostname: string): boolean {
	return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]" || hostname.endsWith(".localhost");
}

function isWildcardHost(hostname: string): boolean {
	const normalized = hostname.replace(/^\[|\]$/g, "").toLowerCase();
	return normalized === "0.0.0.0" || normalized === "::";
}

function firstHeaderValue(value: string | null): string | null {
	if (!value) return null;
	const first = value.split(",")[0]?.trim();
	return first || null;
}

/**
 * Resolves the canonical public origin for WebAuthn and mailed links.
 * Priority: APP_URL env var -> X-Forwarded-Proto + X-Forwarded-Host -> request.url.
 */
export function resolveWebAuthnOriginUrl(env: { APP_URL?: string }, request: Request): URL {
	const configured = env.APP_URL?.trim();
	if (configured) return new URL(configured);

	const forwardedHost = firstHeaderValue(request.headers.get("x-forwarded-host"));
	if (forwardedHost) {
		const rawProto = firstHeaderValue(request.headers.get("x-forwarded-proto"))?.replace(/:$/, "").toLowerCase();
		const proto = rawProto === "http" || rawProto === "https" ? rawProto : "https";
		try {
			const candidate = new URL(`${proto}://${forwardedHost}`);
			if (!isWildcardHost(candidate.hostname)) return candidate;
		} catch {
			// Fall through to request.url if forwarded headers are malformed.
		}
	}

	return new URL(request.url);
}
