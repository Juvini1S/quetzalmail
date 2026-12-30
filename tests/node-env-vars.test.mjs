import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { loadApp } from "./helpers/real-db.mjs";

const { app } = await loadApp("node-env-vars", `export { createNodeRuntime } from "./server/runtime/env.ts";`);

// Names documented in .env.docker.example and docs/deploy-docker.md that application code reads from env.
const forwarded = {
	INBOUND_REQUIRE_SIGNED_HEADERS: "1",
	RESEND_API_KEY: "re_test",
	AWS_ACCESS_KEY_ID: "AKIATEST",
	AWS_SECRET_ACCESS_KEY: "secret",
	AWS_REGION: "eu-west-1",
	AWS_DEFAULT_REGION: "eu-west-2",
	CF_ACCOUNT_ID: "acct",
	SPAMHAUS_DQS_KEY: "dqs",
	ABUSECH_AUTH_KEY: "abuse",
	SPAM_DOMAIN_AGE_CHECK: "1",
	APNS_KEY_ID: "kid",
	APNS_TEAM_ID: "team",
	APNS_PRIVATE_KEY: "pem",
	APNS_RELAY_URL: "https://relay.example.com",
	MAIL_HOSTNAME: "mail.example.com",
	SYSTEM_EMAIL_FROM: "no-reply@example.com",
	CF_SYSTEM_EMAIL_FROM: "cf@example.com",
	RESEND_SYSTEM_EMAIL_FROM: "resend@example.com",
	SES_SYSTEM_EMAIL_FROM: "ses@example.com",
	SMTP_SYSTEM_EMAIL_FROM: "smtp@example.com",
	CF_VIDEO_TOKEN: "video-tok",
	CF_VIDEO_APP_ID: "video-app",
	CF_VIDEO_PRESET: "group_call_participant",
	CF_CALL_PRESET: "voice_participant",
	CF_VIDEO_SECRET: "video-secret",
	JITSI_DOMAIN: "meet.example.com",
	JITSI_SECRET: "jitsi-secret",
	IMAP_HOST: "imap.example.com",
	IMAP_PORT: "993",
	IMAP_SECURITY: "tls",
	IMAP_USER: "imap-user",
	IMAP_PASSWORD: "imap-password",
	IMAP_MAILBOX: "INBOX",
	SMTP_HOST: "smtp.example.com",
	SMTP_PORT: "587",
	SMTP_SECURITY: "starttls",
	SMTP_USER: "smtp-user",
	SMTP_PASSWORD: "smtp-password",
	OIDC_ISSUER: "https://idp.example.com/realms/x",
	OIDC_CLIENT_ID: "mailflare",
	OIDC_CLIENT_SECRET: "secret",
	OIDC_LABEL: "Acme ID",
	OIDC_REQUIRED_CLAIMS: '{"idp":"github"}',
	PASSWORD_LOGIN: "off",
};

test("the Node runtime env carries the documented variables, including the signed-header hardening flag", (t) => {
	const dataDir = mkdtempSync(join(tmpdir(), "quetzalmail-node-env-"));
	const saved = { ...process.env };
	Object.assign(process.env, forwarded, { DATA_DIR: dataDir });
	const runtime = app.createNodeRuntime();
	t.after(() => {
		for (const queue of [runtime.inboundQueue, runtime.outboundQueue, runtime.agentQueue]) queue.stop();
		runtime.database?.db.close();
		for (const key of Object.keys(forwarded)) delete process.env[key];
		Object.assign(process.env, saved);
		rmSync(dataDir, { recursive: true, force: true });
	});
	for (const [name, value] of Object.entries(forwarded)) assert.equal(runtime.env[name], value, name);
});
