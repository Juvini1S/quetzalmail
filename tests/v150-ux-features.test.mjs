import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import test, { after } from "node:test";
import { build } from "esbuild";

const root = fileURLToPath(new URL("../", import.meta.url));
const temp = mkdtempSync(join(root, "node_modules", "mailflare-v150-ux-"));
after(() => rmSync(temp, { recursive: true, force: true }));

await build({
	stdin: {
		contents: `
			export { detectForgottenAttachment, extractPastedFiles } from "./src/components/compose/forgotten-attachment.ts";
			export { filterCommands } from "./src/components/shortcuts/command-palette-utils.ts";
			export { isAccentColor, ACCENT_OPTIONS } from "./src/components/theme-accent-utils.ts";
			export { getAccountPreferenceKey } from "./src/lib/auth/account-path.ts";
			export { filterEmojis } from "./src/components/compose/emoji-data.ts";
			export {
				cleanEmailSubjectForEvent,
				buildCalendarEventFromEmailHref,
				parseCalendarEventDraftFromParams,
			} from "./src/lib/calendar/event-from-email.ts";
			export { analyzeEmailLink, stripLinkTrackingParams } from "./src/lib/email/link-safety.ts";
			export { formatTabTitleWithUnread } from "./src/components/route-title-utils.ts";
			export { isReaderFontSize } from "./src/components/messages/use-reader-font-size.ts";
		`,
		resolveDir: root,
		sourcefile: "v150-ux-entry.ts",
		loader: "ts",
	},
	outfile: join(temp, "bundle.mjs"),
	bundle: true,
	platform: "node",
	format: "esm",
	packages: "external",
	alias: { "@": join(root, "src") },
	logLevel: "silent",
});

const mod = await import(pathToFileURL(join(temp, "bundle.mjs")).href);

test("detectForgottenAttachment catches Spanish and English mentions while ignoring quotes and signatures", () => {
	assert.equal(mod.detectForgottenAttachment("Factura", "<p>Hola, te adjunto el comprobante de pago.</p>"), true);
	assert.equal(mod.detectForgottenAttachment("Invoice", "<p>Please find attached the Q4 report.</p>"), true);
	assert.equal(mod.detectForgottenAttachment("Archivo adjunto", "<p>Saludos!</p>"), true);
	assert.equal(mod.detectForgottenAttachment("Documento", "<p>Segue anexo o contrato.</p>"), true);

	// Normal message without attachment mention
	assert.equal(mod.detectForgottenAttachment("Reunión", "<p>Nos vemos mañana a las 10am.</p>"), false);

	// Quoted reply mentioning attachment should NOT trigger a false positive
	assert.equal(
		mod.detectForgottenAttachment(
			"Re: Factura",
			"<p>Recibido, muchas gracias!</p><blockquote><p>Te adjunto la factura PDF.</p></blockquote>",
		),
		false,
	);

	// Mailbox signature containing "archivo adjunto" should NOT trigger a false positive
	assert.equal(
		mod.detectForgottenAttachment(
			"Hola",
			"<p>Todo listo por acá.</p><p>--<br>Nota: revise siempre el archivo adjunto.</p>",
			"Nota: revise siempre el archivo adjunto.",
		),
		false,
	);
});

test("extractPastedFiles renames generic clipboard screenshots and preserves named files", () => {
	const now = new Date(2026, 11, 26, 23, 45, 12);
	const unnamed = new File([new Uint8Array([1, 2, 3])], "image.png", { type: "image/png" });
	const named = new File([new Uint8Array([4, 5])], "factura-2026.pdf", { type: "application/pdf" });

	const extracted = mod.extractPastedFiles({
		items: [
			{ kind: "file", getAsFile: () => unnamed },
			{ kind: "file", getAsFile: () => named },
		],
		files: [],
	}, now);

	assert.equal(extracted.length, 2);
	assert.equal(extracted[0].name, "screenshot-20261226-234512-1.png");
	assert.equal(extracted[1].name, "factura-2026.pdf");
});

test("filterCommands matches Spanish and accented labels without requiring diacritics", () => {
	const commands = [
		{ id: "1", title: "Color de acento: Índigo", category: "Settings", perform() {} },
		{ id: "2", title: "Color de acento: Ámbar", category: "Settings", perform() {} },
		{ id: "3", title: "Configuración de cuenta", category: "Settings", perform() {} },
	];
	assert.deepEqual(mod.filterCommands(commands, "indigo").map((c) => c.id), ["1"]);
	assert.deepEqual(mod.filterCommands(commands, "ambar").map((c) => c.id), ["2"]);
	assert.deepEqual(mod.filterCommands(commands, "configuracion").map((c) => c.id), ["3"]);
});

test("accent color helpers validate every supported palette", () => {
	for (const option of mod.ACCENT_OPTIONS) {
		assert.equal(mod.isAccentColor(option.value), true);
	}
	assert.equal(mod.isAccentColor("neon-pink"), false);
});

test("getAccountPreferenceKey keeps slot 0 compatible while isolating /u/1 and /u/2 preferences", () => {
	assert.equal(mod.getAccountPreferenceKey("quetzalmail-theme", null), "quetzalmail-theme");
	assert.equal(mod.getAccountPreferenceKey("quetzalmail-theme", 0), "quetzalmail-theme");
	assert.equal(mod.getAccountPreferenceKey("quetzalmail-theme", 1), "quetzalmail-theme:u:1");
	assert.equal(mod.getAccountPreferenceKey("quetzalmail-list-density", 2), "quetzalmail-list-density:u:2");
});

test("filterEmojis supports accent-insensitive bilingual search and category filtering", () => {
	assert.ok(mod.filterEmojis("reunión", "smileys", []).includes("📅"));
	assert.ok(mod.filterEmojis("fuego", "smileys", []).includes("🔥"));
	assert.ok(mod.filterEmojis("thanks", "work", []).includes("🙏"));
	assert.deepEqual(mod.filterEmojis("", "recent", ["🎉", "🔥"]), ["🎉", "🔥"]);
	assert.equal(mod.filterEmojis("zzzz-not-an-emoji", "smileys", []).length, 0);
});

test("email-to-calendar helpers strip reply prefixes, preserve /u/N slots, and parse draft params", () => {
	assert.equal(mod.cleanEmailSubjectForEvent("Re: Fwd: Revisión Q4"), "Revisión Q4");
	assert.equal(mod.cleanEmailSubjectForEvent("RV: Demo con cliente"), "Demo con cliente");

	const href = mod.buildCalendarEventFromEmailHref({
		subject: "Re: Demo QuetzalMail v1.5",
		senderAddress: "Ana López <ana@empresa.com>",
		snippet: "Hola Dennis,\n  confirmamos la llamada para revisar la demo.",
		accountIndex: 1,
	});
	assert.ok(href.startsWith("/u/1/calendar?"));

	const url = new URL(`https://mail.example${href}`);
	const parsed = mod.parseCalendarEventDraftFromParams(url.searchParams);
	assert.deepEqual(parsed, {
		title: "Demo QuetzalMail v1.5",
		guests: "ana@empresa.com",
		description: "Hola Dennis, confirmamos la llamada para revisar la demo.",
	});
	assert.equal(mod.parseCalendarEventDraftFromParams(new URLSearchParams("event=abc")), null);
});

test("analyzeEmailLink detects phishing mismatches, punycode, credentials, IP hosts, and unsafe schemes", () => {
	const mismatch = mod.analyzeEmailLink("https://login-verify.xyz/steal", "https://paypal.com/security");
	assert.equal(mismatch.safe, false);
	assert.equal(mismatch.reason, "domain_mismatch");
	assert.equal(mismatch.claimedHost, "paypal.com");
	assert.equal(mismatch.actualHost, "login-verify.xyz");

	const punycode = mod.analyzeEmailLink("https://xn--pypal-4ve.com/login", "Verify account");
	assert.equal(punycode.safe, false);
	assert.equal(punycode.reason, "punycode");

	const creds = mod.analyzeEmailLink("https://paypal.com@evil.example/login", "Open PayPal");
	assert.equal(creds.safe, false);
	assert.equal(creds.reason, "embedded_credentials");

	const ipHost = mod.analyzeEmailLink("http://198.51.100.42/auth", "Sign in now");
	assert.equal(ipHost.safe, false);
	assert.equal(ipHost.reason, "ip_host");

	const jsLink = mod.analyzeEmailLink("javascript:alert(1)", "Click");
	assert.equal(jsLink.safe, false);
	assert.equal(jsLink.reason, "unsafe_protocol");

	// Safe cases: same registrable domain, normal button text, filename text, email text
	assert.equal(mod.analyzeEmailLink("https://accounts.quetzalmail.com/verify", "https://quetzalmail.com/verify").safe, true);
	assert.equal(mod.analyzeEmailLink("https://www.quetzalmail.com/docs", "Download invoice.pdf").safe, true);
	assert.equal(mod.analyzeEmailLink("https://www.quetzalmail.com/support", "support@quetzalmail.com").safe, true);
});

test("stripLinkTrackingParams removes trackers while preserving functional query parameters", () => {
	const res = mod.stripLinkTrackingParams(
		"https://www.quetzalmail.com/pricing?plan=pro&utm_source=newsletter&utm_medium=email&fbclid=abc123&gclid=xyz#team",
	);
	assert.equal(res.strippedCount, 4);
	assert.equal(res.cleanedUrl, "https://www.quetzalmail.com/pricing?plan=pro#team");

	const clean = mod.stripLinkTrackingParams("https://www.quetzalmail.com/verify?token=secret123");
	assert.equal(clean.strippedCount, 0);
	assert.equal(clean.cleanedUrl, "https://www.quetzalmail.com/verify?token=secret123");
});

test("formatTabTitleWithUnread prefixes unread count idempotently and caps at 99+", () => {
	assert.equal(mod.formatTabTitleWithUnread("Inbox - QuetzalMail", 0), "Inbox - QuetzalMail");
	assert.equal(mod.formatTabTitleWithUnread("Inbox - QuetzalMail", 4), "(4) Inbox - QuetzalMail");
	assert.equal(mod.formatTabTitleWithUnread("(4) Inbox - QuetzalMail", 12), "(12) Inbox - QuetzalMail");
	assert.equal(mod.formatTabTitleWithUnread("(12) Inbox - QuetzalMail", 0), "Inbox - QuetzalMail");
	assert.equal(mod.formatTabTitleWithUnread("Inbox - QuetzalMail", 142), "(99+) Inbox - QuetzalMail");
	assert.equal(mod.isReaderFontSize("small"), true);
	assert.equal(mod.isReaderFontSize("large"), true);
	assert.equal(mod.isReaderFontSize("huge"), false);
});
