import { getClientIp } from "./client-ip";

/**
 * Key rate limits by the resolved client IP. Without a per-client key every
 * visitor lands in one shared "unknown" bucket and scanners can lock out
 * legitimate logins; trusting raw forwarding headers here would be worse —
 * a client could rotate them to leave the bucket entirely.
 */
function clientRateLimitKey(request: Request): string {
	return getClientIp(request) ?? "unknown";
}

/** Mobile sign-ins have their own, stricter budget (they skip Turnstile). */
export async function allowDeviceLoginAttempt(env: CloudflareEnv, request: Request): Promise<boolean> {
	const limiter = env.DEVICE_LOGIN_RATE_LIMIT ?? env.LOGIN_RATE_LIMIT;
	if (!limiter) return true;
	try {
		return (await limiter.limit({ key: `device:${clientRateLimitKey(request)}` })).success;
	} catch (error) {
		console.warn("Device login rate limiter unavailable", error);
		return true;
	}
}

/**
 * Public booking submissions send mail from the host's address, so they get a per-client budget of their own.
 * Unlike sign-in, this fails closed: with no limiter bound, or one that errors, nobody can trigger that mail.
 */
export async function allowBookingAttempt(env: CloudflareEnv, request: Request): Promise<boolean> {
	if (!env.LOGIN_RATE_LIMIT) {
		console.warn("Booking refused: LOGIN_RATE_LIMIT is not bound");
		return false;
	}
	try {
		return (await env.LOGIN_RATE_LIMIT.limit({ key: `booking:${clientRateLimitKey(request)}` })).success;
	} catch (error) {
		console.warn("Booking rate limiter unavailable", error);
		return false;
	}
}

const SEND_WINDOW_MS = 60_000;
const DEFAULT_SEND_PER_MINUTE = 30;
const outboundSendBuckets = new Map<string, number[]>();

/**
 * Per-user outbound email rate limit to contain spam bursts from a compromised account or API key.
 * Enforces a local sliding window (default 30 sends/min/user) and also checks a bound Worker limiter when present.
 */
export async function allowOutboundSendAttempt(env: CloudflareEnv, userId: string): Promise<boolean> {
	const limit = Number(process.env.OUTBOUND_RATE_LIMIT_PER_MIN || DEFAULT_SEND_PER_MINUTE);
	const cap = Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : DEFAULT_SEND_PER_MINUTE;
	const now = Date.now();
	const cutoff = now - SEND_WINDOW_MS;
	const timestamps = (outboundSendBuckets.get(userId) ?? []).filter((ts) => ts > cutoff);
	if (timestamps.length >= cap) {
		outboundSendBuckets.set(userId, timestamps);
		return false;
	}
	timestamps.push(now);
	outboundSendBuckets.set(userId, timestamps);
	if (outboundSendBuckets.size > 5000) {
		for (const [k, list] of outboundSendBuckets) {
			if (!list.length || list[list.length - 1] <= cutoff) outboundSendBuckets.delete(k);
		}
	}
	const limiter = env.AGENT_RATE_LIMIT;
	if (limiter) {
		try {
			const outcome = await limiter.limit({ key: `send:${userId}` });
			if (!outcome.success) return false;
		} catch (error) {
			console.warn("Outbound send rate limiter unavailable", error);
		}
	}
	return true;
}

export async function allowLoginAttempt(env: CloudflareEnv, request: Request): Promise<boolean> {
	if (!env.LOGIN_RATE_LIMIT) return true;
	try {
		const outcome = await env.LOGIN_RATE_LIMIT.limit({ key: clientRateLimitKey(request) });
		return outcome.success;
	} catch (error) {
		console.warn("Login rate limiter unavailable", error);
		return true;
	}
}
