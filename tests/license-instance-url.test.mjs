import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import test, { after } from "node:test";
import { build } from "esbuild";

const project = join(dirname(fileURLToPath(import.meta.url)), "..");
const temporary = mkdtempSync(join(project, "tests", ".tmp-license-instance-url-"));
after(() => { rmSync(temporary, { recursive: true, force: true }); });

await build({
	entryPoints: [join(project, "src", "lib", "licenses", "utils.ts")],
	outfile: join(temporary, "utils.mjs"),
	bundle: true,
	platform: "node",
	format: "esm",
	packages: "external",
	alias: { "@": join(project, "src") },
	logLevel: "silent",
});

const { resolveLicenseInstanceUrl, resolveConfiguredInstanceUrl } = await import(
	pathToFileURL(join(temporary, "utils.mjs")).href,
);

function withAppUrl(value, fn) {
	const previous = process.env.APP_URL;
	if (value === undefined) delete process.env.APP_URL;
	else process.env.APP_URL = value;
	try {
		return fn();
	} finally {
		if (previous === undefined) delete process.env.APP_URL;
		else process.env.APP_URL = previous;
	}
}

test("resolveLicenseInstanceUrl prefers process.env.APP_URL over forwarded headers and request.url", () => {
	withAppUrl("https://mail.example.com/inbox/", () => {
		const request = new Request("https://0.0.0.0:3000/api/licenses/activate", {
			headers: { "x-forwarded-proto": "http", "x-forwarded-host": "proxy.example.com" },
		});
		assert.equal(resolveLicenseInstanceUrl(request), "https://mail.example.com");
		assert.equal(resolveConfiguredInstanceUrl(), "https://mail.example.com");
	});
});

test("resolveLicenseInstanceUrl prefers env.APP_URL when passed from runtime bindings", () => {
	withAppUrl("https://fallback.example.com", () => {
		const request = new Request("https://0.0.0.0:3000/api/licenses/validate");
		assert.equal(
			resolveLicenseInstanceUrl(request, { APP_URL: "https://mail.quetzalmail.com/" }),
			"https://mail.quetzalmail.com",
		);
	});
});

test("resolveLicenseInstanceUrl falls back to x-forwarded-proto and x-forwarded-host when APP_URL is unset", () => {
	withAppUrl(undefined, () => {
		const request = new Request("https://0.0.0.0:3000/api/licenses/activate", {
			headers: {
				"x-forwarded-proto": "https, http",
				"x-forwarded-host": "mail.dennisit.com.es, 0.0.0.0:3000",
			},
		});
		assert.equal(resolveLicenseInstanceUrl(request), "https://mail.dennisit.com.es");
	});
});

test("resolveLicenseInstanceUrl ignores invalid APP_URL and falls back to forwarded headers", () => {
	withAppUrl("not-a-valid-url", () => {
		const request = new Request("http://0.0.0.0:3000/api/licenses/validate", {
			headers: { "x-forwarded-proto": "https", "x-forwarded-host": "mail.example.com" },
		});
		assert.equal(resolveLicenseInstanceUrl(request), "https://mail.example.com");
	});
});

test("resolveLicenseInstanceUrl falls back to request.url origin when neither APP_URL nor forwarded headers exist", () => {
	withAppUrl(undefined, () => {
		const request = new Request("https://mail.example.com/api/licenses/activate");
		assert.equal(resolveLicenseInstanceUrl(request), "https://mail.example.com");
	});
});
