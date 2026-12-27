import assert from "node:assert/strict";
import test from "node:test";
import { loadApp, sharedMailboxSeed } from "./helpers/real-db.mjs";

let currentUser = null;
let currentEnv = null;

const { app, newDatabase } = await loadApp("unified-inbox-storage", `
	export { GET as listMessages } from "./packages/plugin-app-email/src/routes/messages/route.ts";
	export { POST as markAllRead } from "./packages/plugin-app-email/src/routes/messages/mark-all-read/route.ts";
	export { GET as getStorage } from "./packages/plugin-app-email/src/routes/messages/storage/route.ts";
`, {
	mocks: {
		"@/lib/cloudflare": `export function getEnv() { return globalThis.__testEnv; }`,
		"@/lib/auth/cookies": `export async function getCurrentUser() { return globalThis.__testUser; }`,
		"@/lib/apps/gate": `export function appGate(_appId, handler) { return handler; }`,
	},
});

const delegateUser = { id: "delegate", email: "delegate@example.com", name: "Delegate", role: "user" };
const adminUser = { id: "admin", email: "admin@example.com", name: "Admin", role: "admin" };

const messagesSeed = `
	${sharedMailboxSeed("read_only")}
	INSERT INTO messages (id, user_id, mailbox_id, direction, from_addr, to_addr, subject, text_body, html_body, status, read, starred, created_at) VALUES
		('m-del-1', 'delegate', 'mb-delegate', 'inbound', 'alice@example.net', 'delegate@example.com', 'With PDF', 'Hello world', '<p>Hello world</p>', 'received', 0, 0, 100),
		('m-del-2', 'delegate', 'mb-delegate', 'inbound', 'bob@example.net', 'delegate@example.com', 'Inline only', 'Logo body', '<p>Logo</p>', 'received', 0, 1, 200),
		('m-del-arch', 'delegate', 'mb-delegate', 'inbound', 'carol@example.net', 'delegate@example.com', 'Archived unread', 'Old mail', '', 'archived', 0, 0, 250),
		('m-team-1', 'admin', 'mb-team', 'inbound', 'client@example.net', 'team@example.com', 'Shared ticket', 'Need help', '', 'received', 0, 0, 300),
		('m-admin-priv', 'admin', 'mb-admin', 'inbound', 'boss@example.net', 'admin@example.com', 'Private admin', 'Secret text', '', 'received', 0, 0, 400);
	INSERT INTO message_attachments (id, message_id, filename, content_type, size, r2_key, disposition, created_at) VALUES
		('att-pdf', 'm-del-1', 'invoice.pdf', 'application/pdf', 2048, 'k1', 'attachment', 100),
		('att-trashed', 'm-del-2', 'deleted.zip', 'application/zip', 9999, 'k2', 'attachment', 200),
		('att-inline', 'm-del-2', 'logo.png', 'image/png', 512, 'k3', 'inline', 200),
		('att-team', 'm-team-1', 'report.csv', 'text/csv', 1024, 'k4', 'attachment', 300);
	UPDATE message_attachments SET trashed_at = 250 WHERE id = 'att-trashed';
`;

function setContext(env, user) {
	currentEnv = env;
	currentUser = user;
	globalThis.__testEnv = currentEnv;
	globalThis.__testUser = currentUser;
}

test("GET /api/messages flags hasAttachments only for non-inline, non-trashed attachments", async (t) => {
	const { env } = await newDatabase(t, messagesSeed);
	setContext(env, delegateUser);

	const response = await app.listMessages(new Request("https://mail.example/api/messages?direction=inbound&status=received"));
	assert.equal(response.status, 200);
	const body = await response.json();
	const byId = new Map(body.messages.map((m) => [m.id, m]));

	assert.equal(byId.get("m-del-1")?.hasAttachments, true, "regular attachment sets hasAttachments");
	assert.equal(byId.get("m-team-1")?.hasAttachments, true, "unified inbox includes shared mailbox attachments");
	assert.equal(byId.get("m-del-2")?.hasAttachments, undefined, "inline-only and trashed attachments do not trigger clip badge");
	assert.equal(byId.has("m-admin-priv"), false, "inaccessible mailbox messages stay hidden");
});

test("POST /api/messages/mark-all-read respects mailbox scope, folder scope, and access control", async (t) => {
	const { env, sqlite } = await newDatabase(t, messagesSeed);
	setContext(env, delegateUser);

	// Reject inaccessible mailbox
	const forbidden = await app.markAllRead(new Request("https://mail.example/api/messages/mark-all-read", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ folder: "inbox", mailboxId: "mb-admin" }),
	}));
	assert.equal(forbidden.status, 404);

	// Mark only delegate personal inbox as read
	const singleRes = await app.markAllRead(new Request("https://mail.example/api/messages/mark-all-read", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ folder: "inbox", mailboxId: "mb-delegate" }),
	}));
	assert.equal(singleRes.status, 200);
	assert.deepEqual(await singleRes.json(), { ok: true, updated: 2 });

	const rowsAfterSingle = Object.fromEntries(
		sqlite.prepare("SELECT id, read FROM messages").all().map((row) => [row.id, row.read]),
	);
	assert.equal(rowsAfterSingle["m-del-1"], 1);
	assert.equal(rowsAfterSingle["m-del-2"], 1);
	assert.equal(rowsAfterSingle["m-del-arch"], 0, "archived folder is untouched");
	assert.equal(rowsAfterSingle["m-team-1"], 0, "other mailbox is untouched in single-mailbox mode");
	assert.equal(rowsAfterSingle["m-admin-priv"], 0, "inaccessible mailbox is untouched");

	// Mark unified inbox (mailboxId: null) as read -> catches remaining shared inbox unread
	const unifiedRes = await app.markAllRead(new Request("https://mail.example/api/messages/mark-all-read", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ folder: "inbox", mailboxId: null }),
	}));
	assert.equal(unifiedRes.status, 200);
	assert.deepEqual(await unifiedRes.json(), { ok: true, updated: 1 });

	const rowsAfterUnified = Object.fromEntries(
		sqlite.prepare("SELECT id, read FROM messages").all().map((row) => [row.id, row.read]),
	);
	assert.equal(rowsAfterUnified["m-team-1"], 1, "shared mailbox unread is marked read in unified mode");
	assert.equal(rowsAfterUnified["m-admin-priv"], 0, "inaccessible mailbox stays untouched even in unified mode");
});

test("GET /api/messages/storage aggregates message bodies and non-trashed attachments per mailbox or unified", async (t) => {
	const { env } = await newDatabase(t, messagesSeed);
	setContext(env, delegateUser);

	const singleRes = await app.getStorage(new Request("https://mail.example/api/messages/storage?mailboxId=mb-delegate"));
	assert.equal(singleRes.status, 200);
	const single = await singleRes.json();
	// m-del-1: 'Hello world'(11) + '<p>Hello world</p>'(18) = 29
	// m-del-2: 'Logo body'(9) + '<p>Logo</p>'(11) = 20
	// m-del-arch: 'Old mail'(8) + ''(0) = 8 => total messagesBytes = 57
	// attachments non-trashed: att-pdf(2048) + att-inline(512) = 2560 (att-trashed ignored)
	assert.equal(single.messageCount, 3);
	assert.equal(single.messagesBytes, 57);
	assert.equal(single.attachmentsBytes, 2560);
	assert.equal(single.usedBytes, 57 + 2560);

	// Unified storage across mb-delegate + mb-team
	const unifiedRes = await app.getStorage(new Request("https://mail.example/api/messages/storage"));
	assert.equal(unifiedRes.status, 200);
	const unified = await unifiedRes.json();
	// Adds m-team-1: 'Need help'(9) + att-team(1024)
	assert.equal(unified.messageCount, 4);
	assert.equal(unified.messagesBytes, 57 + 9);
	assert.equal(unified.attachmentsBytes, 2560 + 1024);
	assert.equal(unified.usedBytes, 57 + 9 + 2560 + 1024);

	// Admin check: private mailbox forbidden for delegate
	const forbidden = await app.getStorage(new Request("https://mail.example/api/messages/storage?mailboxId=mb-admin"));
	assert.equal(forbidden.status, 404);

	// Admin can read own mailbox
	setContext(env, adminUser);
	const adminRes = await app.getStorage(new Request("https://mail.example/api/messages/storage?mailboxId=mb-admin"));
	assert.equal(adminRes.status, 200);
	const adminStats = await adminRes.json();
	assert.equal(adminStats.messageCount, 1);
	assert.equal(adminStats.messagesBytes, 11);
	assert.equal(adminStats.attachmentsBytes, 0);
});
