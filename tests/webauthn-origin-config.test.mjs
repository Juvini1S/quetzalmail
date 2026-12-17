import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { resolveWebAuthnOriginUrl } from "../src/lib/auth/webauthn/origin-utils.ts";

describe("webauthn origin resolution", () => {
	it("prefers APP_URL over forwarded headers and request.url", () => {
		const req = new Request("http://0.0.0.0:3000/api/auth/passkey/options", {
			headers: {
				"x-forwarded-proto": "https",
				"x-forwarded-host": "proxy.example.com",
			},
		});
		const url = resolveWebAuthnOriginUrl({ APP_URL: "https://mail.quetzalmail.com/" }, req);
		assert.equal(url.origin, "https://mail.quetzalmail.com");
		assert.equal(url.hostname, "mail.quetzalmail.com");
	});

	it("falls back to x-forwarded-proto and x-forwarded-host behind Docker reverse proxy", () => {
		const req = new Request("http://0.0.0.0:3000/api/auth/passkey/options", {
			headers: {
				"x-forwarded-proto": "https, http",
				"x-forwarded-host": "mail.quetzalmail.com, 127.0.0.1:3003",
			},
		});
		const url = resolveWebAuthnOriginUrl({ APP_URL: "" }, req);
		assert.equal(url.origin, "https://mail.quetzalmail.com");
		assert.equal(url.hostname, "mail.quetzalmail.com");
	});

	it("ignores wildcard forwarded host and falls back to request.url", () => {
		const req = new Request("https://direct.quetzalmail.com/api/auth/passkey/options", {
			headers: {
				"x-forwarded-proto": "http",
				"x-forwarded-host": "0.0.0.0:3000",
			},
		});
		const url = resolveWebAuthnOriginUrl({ APP_URL: undefined }, req);
		assert.equal(url.origin, "https://direct.quetzalmail.com");
	});
});
