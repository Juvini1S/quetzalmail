import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import test, { after } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
import { JSDOM } from "jsdom";

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "https://mail.example/u/0/inbox" });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.DOMParser = dom.window.DOMParser;
globalThis.Node = dom.window.Node;
globalThis.Element = dom.window.Element;
globalThis.HTMLElement = dom.window.HTMLElement;

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dir = mkdtempSync(join(root, "node_modules", "quetzalmail-print-message-"));
after(() => rmSync(dir, { recursive: true, force: true }));

await build({
	stdin: {
		contents: `export { buildPrintableMessageHtml } from "./src/lib/email/print-message.ts";`,
		resolveDir: root,
		sourcefile: "print-message-entry.ts",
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

const { buildPrintableMessageHtml } = await import(pathToFileURL(join(dir, "entry.mjs")).href);

const labels = {
	from: "From",
	to: "To",
	cc: "cc",
	date: "Date",
	attachments: "Attachments (1)",
	noSubject: "(no subject)",
};

test("builds a clean light-paper printable document with escaped metadata and attachments", () => {
	const html = buildPrintableMessageHtml({
		appName: "QuetzalMail",
		subject: "Invoice <2026> & Receipt",
		from: "Billing <billing@quetzalmail.com>",
		to: "dennis@quetzalmail.com",
		cc: "team@quetzalmail.com",
		date: "Dec 26, 2026, 10:00 PM",
		bodyText: "Hello <world>\nLine 2",
		attachments: [{ filename: "invoice.pdf", size: 24576 }],
		labels,
	});

	assert.match(html, /QuetzalMail/);
	assert.match(html, /Invoice &lt;2026&gt; &amp; Receipt/);
	assert.match(html, /Billing &lt;billing@quetzalmail\.com&gt;/);
	assert.match(html, /team@quetzalmail\.com/);
	assert.match(html, /Hello &lt;world&gt;\nLine 2/);
	assert.match(html, /invoice\.pdf/);
	assert.match(html, /24\.0 KB/);
});

test("sanitizes unsafe scripts and event handlers from HTML email bodies", () => {
	const html = buildPrintableMessageHtml({
		appName: "QuetzalMail",
		subject: "HTML mail",
		from: "sender@example.com",
		bodyHtml: `<p>Safe body</p><script>alert(1)</script><img src="https://example.com/a.png" onerror="alert(2)">`,
		labels,
	});

	assert.match(html, /Safe body/);
	assert.doesNotMatch(html, /<script/i);
	assert.doesNotMatch(html, /onerror=/i);
});
