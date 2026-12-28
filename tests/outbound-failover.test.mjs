import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import test, { after } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const directory = mkdtempSync(join(root, "node_modules", "quetzalmail-failover-test-"));
after(() => rmSync(directory, { recursive: true, force: true }));

await build({
	stdin: {
		contents: `
			export {
				assertSafeSmtpRelayHost,
				clearProviderCooldown,
				COMMUNITY_MAX_PROVIDERS,
				COMMERCIAL_MAX_PROVIDERS,
				getProviderCooldown,
				isFailoverEligibleError,
				listDomainCooldowns,
				markProviderCooldown,
				shouldCooldownProvider,
				SMTP_RELAY_PRESETS,
				toPublicFallback,
			} from "./src/lib/email/outbound-failover.ts";
		`,
		resolveDir: root,
		loader: "ts",
	},
	bundle: true,
	format: "esm",
	platform: "node",
	target: "node22",
	alias: { "@": join(root, "src") },
	external: ["cloudflare:workers", "better-sqlite3", "pg", "postgres", "mysql2"],
	outfile: join(directory, "bundle.mjs"),
});

const mod = await import(pathToFileURL(join(directory, "bundle.mjs")).href);

test("enforces Community (2) and Commercial (5) provider limits", () => {
	assert.equal(mod.COMMUNITY_MAX_PROVIDERS, 2);
	assert.equal(mod.COMMERCIAL_MAX_PROVIDERS, 5);
});

test("includes presets for SMTP2GO, Bird, Brevo, Mailgun, Postmark, and Custom", () => {
	assert.deepEqual(
		mod.SMTP_RELAY_PRESETS.map((p) => p.id),
		["smtp2go", "bird", "brevo", "mailgun", "postmark", "custom"],
	);
});

test("blocks cloud metadata hostnames and invalid SMTP hosts", () => {
	assert.throws(() => mod.assertSafeSmtpRelayHost("169.254.169.254"));
	assert.throws(() => mod.assertSafeSmtpRelayHost("metadata.google.internal"));
	assert.throws(() => mod.assertSafeSmtpRelayHost("bad host/path"));
	assert.equal(mod.assertSafeSmtpRelayHost("  Mail.SMTP2GO.com  "), "mail.smtp2go.com");
});

test("fails over on quota/outage/timeout errors but NOT on bad recipient or suppression errors", () => {
	assert.equal(mod.isFailoverEligibleError(new Error("Resend API 429: daily quota exceeded")), true);
	assert.equal(mod.isFailoverEligibleError(new Error("503 Service Unavailable")), true);
	assert.equal(mod.isFailoverEligibleError(new Error("The SMTP server did not answer in time")), true);
	assert.equal(mod.isFailoverEligibleError(new Error("550 5.1.1 User unknown")), false);
	assert.equal(mod.isFailoverEligibleError(new Error("All recipients are on the suppression list")), false);
	assert.equal(mod.isFailoverEligibleError(new Error("Message too large")), false);
});

test("marks quota/timeout errors for cooldown and manages per-domain cooldown map", () => {
	assert.equal(mod.shouldCooldownProvider(new Error("429 Too Many Requests")), true);
	assert.equal(mod.shouldCooldownProvider(new Error("Daily limit exceeded")), true);
	assert.equal(mod.shouldCooldownProvider(new Error("ECONNREFUSED")), true);
	assert.equal(mod.shouldCooldownProvider(new Error("Random one-off parse error")), false);

	const key = "dom_test:fb_1";
	mod.clearProviderCooldown(key);
	assert.equal(mod.getProviderCooldown(key), null);

	mod.markProviderCooldown(key, "429 quota exceeded");
	assert.ok(mod.getProviderCooldown(key)?.reason.includes("429"));
	assert.ok("fb_1" in mod.listDomainCooldowns("dom_test"));

	mod.clearProviderCooldown(key);
	assert.equal(mod.getProviderCooldown(key), null);
});

test("redacts encrypted passwords when serializing public fallbacks", () => {
	const pub = mod.toPublicFallback({
		id: "fb_smtp2go",
		kind: "smtp_custom",
		preset: "smtp2go",
		label: "SMTP2GO",
		hostname: "mail.smtp2go.com",
		port: 587,
		security: "starttls",
		username: "user@example.com",
		passwordEncrypted: "enc1.iv.ciphertext",
		enabled: true,
	});
	assert.equal(pub.kind, "smtp_custom");
	assert.equal(pub.hasPassword, true);
	assert.equal("passwordEncrypted" in pub, false);
});
