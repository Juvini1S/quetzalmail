import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import test, { after } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dir = mkdtempSync(join(root, "node_modules", "quetzalmail-account-path-"));
after(() => rmSync(dir, { recursive: true, force: true }));

await build({
	stdin: {
		contents: `
			export * from "./src/lib/auth/account-path.ts";
			export { getOrderedAccountTokens, getAccountTokenAtIndex } from "./src/lib/auth/accounts.ts";
			export { getSessionTokenFromRequestHeaders } from "./src/lib/auth/session.ts";
			export { getSessionTokenFromRequest } from "./src/lib/realtime/utils.ts";
			export { readerFolderOf } from "./src/lib/promotions/move-utils.ts";
			export { getMailboxesBase } from "./src/app/(admin)/mailboxes/utils.ts";
			export { getUserTimeZoneStorageKey, shouldReloadForTimeZoneStorageEvent } from "./src/lib/time/client.ts";
		`,
		resolveDir: root,
		sourcefile: "account-path-entry.ts",
	},
	outfile: join(dir, "entry.mjs"),
	bundle: true,
	platform: "node",
	format: "esm",
	target: "node22",
	tsconfig: join(root, "tsconfig.json"),
	packages: "external",
	logLevel: "silent",
});

const m = await import(pathToFileURL(join(dir, "entry.mjs")).href);

test("parses, strips, and prefixes /u/<index> routes cleanly", () => {
	assert.equal(m.parseAccountIndexFromPath("/u/0"), 0);
	assert.equal(m.parseAccountIndexFromPath("/u/1/inbox"), 1);
	assert.equal(m.parseAccountIndexFromPath("/u/4/inbox/msg-123"), 4);
	assert.equal(m.parseAccountIndexFromPath("/u/12/inbox"), null);
	assert.equal(m.parseAccountIndexFromPath("/inbox"), null);

	assert.equal(m.stripAccountPrefix("/u/1"), "/");
	assert.equal(m.stripAccountPrefix("/u/1/inbox"), "/inbox");
	assert.equal(m.stripAccountPrefix("/u/2/settings/profile"), "/settings/profile");
	assert.equal(m.stripAccountPrefix("/inbox"), "/inbox");

	assert.equal(m.withAccountPrefix("/inbox", 1), "/u/1/inbox");
	assert.equal(m.withAccountPrefix("/", 0), "/u/0");
	assert.equal(m.withAccountPrefix("/inbox/abc?settings=appearance#top", 2), "/u/2/inbox/abc?settings=appearance#top");
	assert.equal(m.withAccountPrefix("/inbox", null), "/inbox");
	// Never double-prefix or prefix API/public/auth routes.
	assert.equal(m.withAccountPrefix("/u/1/inbox", 2), "/u/1/inbox");
	assert.equal(m.withAccountPrefix("/api/messages", 1), "/api/messages");
	assert.equal(m.withAccountPrefix("/login?add=1", 1), "/login?add=1");
	assert.equal(m.withAccountPrefix("/icon-96.png", 1), "/icon-96.png");
});

test("resolves account index from header, query, or same-origin referer only", () => {
	const byHeader = new Request("https://mail.example/api/messages", {
		headers: { "x-quetzalmail-account-index": "2" },
	});
	assert.equal(m.parseAccountIndexFromRequest(byHeader), 2);

	const byQuery = new Request("https://mail.example/api/realtime?u=1");
	assert.equal(m.parseAccountIndexFromRequest(byQuery), 1);

	const bySameOriginReferer = new Request("https://mail.example/api/profile/avatar", {
		headers: { referer: "https://mail.example/u/1/inbox" },
	});
	assert.equal(m.parseAccountIndexFromRequest(bySameOriginReferer), 1);

	const byCrossOriginReferer = new Request("https://mail.example/api/profile/avatar", {
		headers: { referer: "https://evil.example/u/1/inbox" },
	});
	assert.equal(m.parseAccountIndexFromRequest(byCrossOriginReferer), null);
});

test("picks the requested account slot token for HTTP and realtime requests", () => {
	const cookie = "ep_session=tok0; ep_accounts=tok0.tok1.tok2";

	assert.equal(m.getAccountTokenAtIndex("tok0.tok1", "tok0", 0), "tok0");
	assert.equal(m.getAccountTokenAtIndex("tok0.tok1", "tok0", 1), "tok1");
	assert.equal(m.getAccountTokenAtIndex("tok0.tok1", "tok0", 2), undefined);
	// Legacy single-cookie fallback still resolves index 0.
	assert.equal(m.getAccountTokenAtIndex(undefined, "tok0", 0), "tok0");

	const apiSlot1 = new Request("https://mail.example/api/messages", {
		headers: { cookie, "x-quetzalmail-account-index": "1" },
	});
	assert.equal(m.getSessionTokenFromRequestHeaders(apiSlot1), "tok1");

	// Explicit Bearer token takes precedence over cookie slot.
	const bearerReq = new Request("https://mail.example/api/messages", {
		headers: { cookie, "x-quetzalmail-account-index": "1", authorization: "Bearer mobile-tok" },
	});
	assert.equal(m.getSessionTokenFromRequestHeaders(bearerReq), "mobile-tok");

	// Realtime WebSocket resolves ?u=N from ep_accounts.
	const wsSlot1 = new Request("https://mail.example/api/realtime?u=1", { headers: { cookie } });
	assert.equal(m.getSessionTokenFromRequest(wsSlot1), "tok1");

	const wsDefault = new Request("https://mail.example/api/realtime", { headers: { cookie } });
	assert.equal(m.getSessionTokenFromRequest(wsDefault), "tok0");
});

test("scopes storage keys cleanly per account slot", () => {
	assert.equal(m.getAccountScopedStorageKey("selected-mailbox-id", 0), "selected-mailbox-id:u:0");
	assert.equal(m.getAccountScopedStorageKey("selected-mailbox-id", 2), "selected-mailbox-id:u:2");
	assert.equal(m.getAccountScopedStorageKey("selected-mailbox-id", null), "selected-mailbox-id");
});

test("route helpers preserve /u/<index> prefixes cleanly", () => {
	assert.equal(m.readerFolderOf("/u/1/inbox/msg-123"), "inbox");
	assert.equal(m.readerFolderOf("/u/0/promotions/msg-456"), "promotions");
	assert.equal(m.readerFolderOf("/u/2/sent/msg-789"), "other");
	assert.equal(m.getMailboxesBase("/u/1/settings/mailboxes"), "/u/1/settings/mailboxes");
	assert.equal(m.getMailboxesBase("/u/1/mailboxes/mb-1"), "/u/1/mailboxes");
	assert.equal(m.getMailboxesBase("/settings/mailboxes"), "/settings/mailboxes");
});

test("cross-tab time zone storage events never reload another account tab", () => {
	assert.equal(m.getUserTimeZoneStorageKey(0), "quetzalmail-user-time-zone:u:0");
	assert.equal(m.getUserTimeZoneStorageKey(1), "quetzalmail-user-time-zone:u:1");
	// Another account writing its slot must not reload slot 0.
	assert.equal(
		m.shouldReloadForTimeZoneStorageEvent(
			{
				key: "quetzalmail-user-time-zone:u:1",
				oldValue: JSON.stringify({ userId: "u2", timeZone: "UTC" }),
				newValue: JSON.stringify({ userId: "u2", timeZone: "America/Guatemala" }),
			},
			0,
		),
		false,
	);
	// Initial population or cross-user write on the same key must not reload.
	assert.equal(
		m.shouldReloadForTimeZoneStorageEvent(
			{
				key: "quetzalmail-user-time-zone:u:0",
				oldValue: null,
				newValue: JSON.stringify({ userId: "u1", timeZone: "America/Guatemala" }),
			},
			0,
		),
		false,
	);
	assert.equal(
		m.shouldReloadForTimeZoneStorageEvent(
			{
				key: "quetzalmail-user-time-zone",
				oldValue: JSON.stringify({ userId: "u1", timeZone: "America/Guatemala" }),
				newValue: JSON.stringify({ userId: "u2", timeZone: "UTC" }),
			},
			null,
		),
		false,
	);
	// Actual time zone change for the same user in the same slot DOES reload.
	assert.equal(
		m.shouldReloadForTimeZoneStorageEvent(
			{
				key: "quetzalmail-user-time-zone:u:0",
				oldValue: JSON.stringify({ userId: "u1", timeZone: "America/Guatemala" }),
				newValue: JSON.stringify({ userId: "u1", timeZone: "America/New_York" }),
			},
			0,
		),
		true,
	);
});
