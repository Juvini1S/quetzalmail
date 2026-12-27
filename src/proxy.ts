import { NextResponse, type NextRequest } from "next/server";
import { ACCOUNT_INDEX_HEADER, parseAccountIndexFromPath, stripAccountPrefix } from "@/lib/auth/account-path";

/**
 * Gmail-style per-tab multi-account URLs (`/u/0/inbox`, `/u/1/inbox`, ...).
 * Rewrites `/u/<index>/...` internally to the real app route while keeping
 * `/u/<index>/...` in the browser address bar and passing the slot index to
 * Server Components and API handlers via `x-quetzalmail-account-index`.
 */
export function proxy(request: NextRequest) {
	const accountIndex = parseAccountIndexFromPath(request.nextUrl.pathname);
	if (accountIndex === null) return NextResponse.next();

	const rewrittenUrl = request.nextUrl.clone();
	rewrittenUrl.pathname = stripAccountPrefix(request.nextUrl.pathname);

	const requestHeaders = new Headers(request.headers);
	requestHeaders.set(ACCOUNT_INDEX_HEADER, String(accountIndex));

	return NextResponse.rewrite(rewrittenUrl, {
		request: { headers: requestHeaders },
	});
}

export const config = {
	matcher: ["/u/:path*"],
};
