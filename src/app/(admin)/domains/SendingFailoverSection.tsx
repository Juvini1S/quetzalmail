"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, ArrowDown, ArrowUp, Check, Plus, Shield, X } from "@/components/icons";
import { useLanguage } from "@/components/language-provider";
import { Button, Input } from "@/design-system";
import type {
	ActiveSendingProvider,
	PublicFallbackEntry,
	SmtpRelayPresetId,
	SmtpRelaySecurity,
	UpsertFallbackInput,
} from "@/lib/email/outbound-failover-types";
import { requestJson } from "./api";

type FailoverResponse = {
	primary: ActiveSendingProvider | "none";
	fallbacks: PublicFallbackEntry[];
	plan: "community" | "pro" | "team";
	maxProviders: number;
	maxFallbacks: number;
	encryptionActive: boolean;
	cooldowns: Record<string, { until: number; reason: string }>;
};

type PresetDef = {
	id: SmtpRelayPresetId;
	name: string;
	hostname: string;
	port: number;
	security: SmtpRelaySecurity;
	spfInclude?: string;
};

const RELAY_PRESETS: PresetDef[] = [
	{ id: "smtp2go", name: "SMTP2GO", hostname: "mail.smtp2go.com", port: 587, security: "starttls", spfInclude: "include:spf.smtp2go.com" },
	{ id: "bird", name: "Bird (SparkPost)", hostname: "smtp.sparkpostmail.com", port: 587, security: "starttls", spfInclude: "include:sparkpostmail.com" },
	{ id: "brevo", name: "Brevo", hostname: "smtp-relay.brevo.com", port: 587, security: "starttls", spfInclude: "include:spf.brevo.com" },
	{ id: "mailgun", name: "Mailgun", hostname: "smtp.mailgun.org", port: 587, security: "starttls", spfInclude: "include:mailgun.org" },
	{ id: "postmark", name: "Postmark", hostname: "smtp.postmarkapp.com", port: 587, security: "starttls", spfInclude: "include:spf.mtasv.net" },
	{ id: "custom", name: "Custom SMTP", hostname: "", port: 587, security: "starttls" },
];

const SECURITY_OPTIONS: { id: SmtpRelaySecurity; label: string }[] = [
	{ id: "starttls", label: "STARTTLS (587)" },
	{ id: "tls", label: "TLS (465)" },
	{ id: "none", label: "None (25)" },
];

const NATIVE_PROVIDERS: { id: ActiveSendingProvider; label: string }[] = [
	{ id: "resend", label: "Resend" },
	{ id: "ses", label: "Amazon SES" },
	{ id: "cloudflare", label: "Cloudflare Email" },
	{ id: "smtp", label: "SMTP (.env)" },
];

type Props = {
	domainId: string;
	primaryProvider: ActiveSendingProvider;
};

function toUpsert(entry: PublicFallbackEntry): UpsertFallbackInput {
	if (entry.kind === "provider") {
		return { id: entry.id, kind: "provider", provider: entry.provider, label: entry.label, enabled: entry.enabled };
	}
	return {
		id: entry.id,
		kind: "smtp_custom",
		preset: entry.preset,
		label: entry.label,
		hostname: entry.hostname,
		port: entry.port,
		security: entry.security,
		username: entry.username,
		enabled: entry.enabled,
	};
}

export default function SendingFailoverSection({ domainId, primaryProvider }: Props) {
	const { t } = useLanguage();
	const [data, setData] = useState<FailoverResponse | null>(null);
	const [reload, setReload] = useState(0);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	const [adding, setAdding] = useState(false);
	const [addMode, setAddMode] = useState<"smtp_custom" | "provider">("smtp_custom");
	const [preset, setPreset] = useState<SmtpRelayPresetId>("smtp2go");
	const [label, setLabel] = useState("SMTP2GO");
	const [hostname, setHostname] = useState("mail.smtp2go.com");
	const [port, setPort] = useState("587");
	const [security, setSecurity] = useState<SmtpRelaySecurity>("starttls");
	const [username, setUsername] = useState("");
	const [password, setPassword] = useState("");
	const [nativeProvider, setNativeProvider] = useState<ActiveSendingProvider>("ses");
	const [testingId, setTestingId] = useState<string | null>(null);
	const [sendingTestId, setSendingTestId] = useState<string | null>(null);
	const [testResult, setTestResult] = useState<Record<string, { ok: boolean; error?: string; sentTo?: string }>>({});
	const [copiedSpf, setCopiedSpf] = useState(false);

	useEffect(() => {
		let active = true;
		requestJson<FailoverResponse>(`/api/domains/${domainId}/failover`, "GET")
			.then((res) => { if (active) setData(res); })
			.catch(() => { /* Keep silent if route unavailable */ });
		return () => { active = false; };
	}, [domainId, primaryProvider, reload]);

	const fallbacks = data?.fallbacks ?? [];
	const maxProviders = data?.maxProviders ?? 2;
	const maxFallbacks = data?.maxFallbacks ?? 1;
	const plan = data?.plan ?? "community";
	const encryptionActive = data?.encryptionActive ?? false;
	const cooldowns = data?.cooldowns ?? {};
	const usedTotal = 1 + fallbacks.length;
	const atLimit = fallbacks.length >= maxFallbacks;

	const availableNative = NATIVE_PROVIDERS.filter(
		(item) =>
			item.id !== primaryProvider &&
			!fallbacks.some((fb) => fb.kind === "provider" && fb.provider === item.id),
	);

	function selectPreset(id: SmtpRelayPresetId) {
		setPreset(id);
		const def = RELAY_PRESETS.find((item) => item.id === id);
		if (!def) return;
		setLabel(def.id === "custom" ? "" : def.name);
		setHostname(def.hostname);
		setPort(String(def.port));
		setSecurity(def.security);
	}

	async function persist(next: UpsertFallbackInput[]) {
		setBusy(true);
		setError("");
		try {
			const saved = await requestJson<FailoverResponse>(`/api/domains/${domainId}/failover`, "PUT", { fallbacks: next });
			setData(saved);
			return true;
		} catch (err) {
			setError(err instanceof Error ? err.message : t("domains.failover.saveFailed"));
			return false;
		} finally {
			setBusy(false);
		}
	}

	async function handleAdd() {
		if (atLimit) return;
		let entry: UpsertFallbackInput;
		if (addMode === "provider") {
			const chosen = availableNative.find((item) => item.id === nativeProvider) ?? availableNative[0];
			if (!chosen) return;
			entry = { kind: "provider", provider: chosen.id, label: chosen.label, enabled: true };
		} else {
			if (!hostname.trim()) {
				setError(t("domains.failover.hostRequired"));
				return;
			}
			entry = {
				kind: "smtp_custom",
				preset,
				label: label.trim() || hostname.trim(),
				hostname: hostname.trim(),
				port: Number(port) || 587,
				security,
				username: username.trim() || undefined,
				password: password || undefined,
				enabled: true,
			};
		}

		const ok = await persist([...fallbacks.map(toUpsert), entry]);
		if (ok) {
			setAdding(false);
			setUsername("");
			setPassword("");
		}
	}

	async function handleMove(index: number, delta: -1 | 1) {
		const target = index + delta;
		if (target < 0 || target >= fallbacks.length) return;
		const copy = [...fallbacks];
		const [moved] = copy.splice(index, 1);
		copy.splice(target, 0, moved);
		await persist(copy.map(toUpsert));
	}

	async function handleToggle(index: number) {
		const copy = fallbacks.map((item, i) => (i === index ? { ...item, enabled: !item.enabled } : item));
		await persist(copy.map(toUpsert));
	}

	async function handleRemove(index: number) {
		const copy = fallbacks.filter((_, i) => i !== index);
		await persist(copy.map(toUpsert));
	}

	async function handleTest(entry: PublicFallbackEntry, sendTestEmail = false) {
		if (sendTestEmail) setSendingTestId(entry.id);
		else setTestingId(entry.id);
		try {
			const body = entry.kind === "provider"
				? { kind: "provider", id: entry.id, provider: entry.provider, sendTestEmail }
				: {
					kind: "smtp_custom",
					id: entry.id,
					hostname: entry.hostname,
					port: entry.port,
					security: entry.security,
					username: entry.username,
					sendTestEmail,
				};
			const res = await requestJson<{ ok: boolean; error?: string; sentTo?: string }>(`/api/domains/${domainId}/failover/test`, "POST", body);
			setTestResult((prev) => ({ ...prev, [entry.id]: res }));
			if (res.ok) setReload((v) => v + 1);
		} catch (err) {
			setTestResult((prev) => ({
				...prev,
				[entry.id]: { ok: false, error: err instanceof Error ? err.message : t("domains.failover.testFailed") },
			}));
		} finally {
			if (sendTestEmail) setSendingTestId(null);
			else setTestingId(null);
		}
	}

	const spfIncludes = Array.from(new Set([
		primaryProvider === "resend" ? "include:_spf.resend.com"
			: primaryProvider === "ses" ? "include:amazonses.com"
			: primaryProvider === "cloudflare" ? "include:_spf.mx.cloudflare.net"
			: null,
		...fallbacks.filter((f) => f.enabled).map((f) => {
			if (f.kind === "provider") {
				if (f.provider === "resend") return "include:_spf.resend.com";
				if (f.provider === "ses") return "include:amazonses.com";
				if (f.provider === "cloudflare") return "include:_spf.mx.cloudflare.net";
				return null;
			}
			return RELAY_PRESETS.find((p) => p.id === f.preset)?.spfInclude ?? null;
		}),
	].filter((item): item is string => Boolean(item))));
	const combinedSpf = spfIncludes.length > 0 ? `v=spf1 ${spfIncludes.join(" ")} ~all` : null;

	async function copySpf() {
		if (!combinedSpf) return;
		try {
			await navigator.clipboard.writeText(combinedSpf);
			setCopiedSpf(true);
			window.setTimeout(() => setCopiedSpf(false), 1800);
		} catch { /* ignore */ }
	}

	const selectedPresetDef = RELAY_PRESETS.find((item) => item.id === preset);

	return (
		<div className="mt-4 border-t border-line pt-3">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<div className="flex items-center gap-2">
					<Shield className="h-4 w-4 text-success-accent" />
					<div>
						<p className="text-xs font-semibold text-fg">{t("domains.failover.title")}</p>
						<p className="text-xs text-fg-muted">{t("domains.failover.subtitle")}</p>
					</div>
				</div>
				<div className="flex items-center gap-2">
					<span className="rounded-full bg-surface-strong px-2.5 py-0.5 text-xs font-medium text-fg-muted">
						{t("domains.failover.capacity", { used: usedTotal, max: maxProviders })}
					</span>
					{!adding && !atLimit && (
						<Button
							type="button"
							size="sm"
							variant="outline"
							className="gap-1 bg-surface px-2.5 text-xs"
							disabled={busy}
							onClick={() => {
								setAdding(true);
								setError("");
								if (availableNative.length > 0) setNativeProvider(availableNative[0].id);
							}}
						>
							<Plus className="h-3.5 w-3.5" />
							{t("domains.failover.add")}
						</Button>
					)}
				</div>
			</div>

			{fallbacks.length > 0 && (
				<ul className="mt-2.5 space-y-2">
					{fallbacks.map((entry, index) => {
						const cooldown = cooldowns[entry.id];
						const tr = testResult[entry.id];
						return (
							<li
								key={entry.id}
								className="rounded-lg border border-line bg-surface px-3 py-2 text-xs"
							>
								<div className="flex flex-wrap items-center justify-between gap-2">
									<div className="flex min-w-0 items-center gap-2">
										<span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface-strong font-mono text-xs font-semibold text-fg">
											#{index + 2}
										</span>
										<div className="min-w-0">
											<div className="flex flex-wrap items-center gap-1.5">
												<span className={`font-medium ${entry.enabled ? "text-fg" : "text-fg-muted line-through"}`}>
													{entry.label || (entry.kind === "provider" ? entry.provider.toUpperCase() : entry.hostname)}
												</span>
												{entry.kind === "smtp_custom" && (
													<span className="truncate font-mono text-xs text-fg-muted">
														{entry.hostname}:{entry.port}
													</span>
												)}
												{cooldown && (
													<span className="rounded-md bg-warning-tint px-1.5 py-0.5 text-xs font-medium text-warning">
														{t("domains.failover.cooldown")}
													</span>
												)}
											</div>
										</div>
									</div>

									<div className="flex items-center gap-1">
										<Button
											type="button"
											size="sm"
											variant="ghost"
											className="px-2 text-xs"
											disabled={busy || testingId === entry.id || sendingTestId === entry.id}
											onClick={() => void handleTest(entry, false)}
										>
											{testingId === entry.id ? t("domains.failover.testing") : t("domains.failover.test")}
										</Button>
										<Button
											type="button"
											size="sm"
											variant="ghost"
											className="px-2 text-xs"
											disabled={busy || testingId === entry.id || sendingTestId === entry.id}
											onClick={() => void handleTest(entry, true)}
										>
											{sendingTestId === entry.id ? t("domains.failover.sendingTest") : t("domains.failover.sendTest")}
										</Button>
										<Button
											type="button"
											size="sm"
											variant="ghost"
											className="px-1.5 text-xs"
											disabled={busy}
											onClick={() => void handleToggle(index)}
										>
											{entry.enabled ? t("domains.failover.active") : t("domains.failover.paused")}
										</Button>
										<Button
											type="button"
											size="sm"
											variant="ghost"
											className="h-6 w-6 p-0"
											disabled={busy || index === 0}
											aria-label={t("domains.failover.moveUp")}
											onClick={() => void handleMove(index, -1)}
										>
											<ArrowUp className="h-3.5 w-3.5" />
										</Button>
										<Button
											type="button"
											size="sm"
											variant="ghost"
											className="h-6 w-6 p-0"
											disabled={busy || index === fallbacks.length - 1}
											aria-label={t("domains.failover.moveDown")}
											onClick={() => void handleMove(index, 1)}
										>
											<ArrowDown className="h-3.5 w-3.5" />
										</Button>
										<Button
											type="button"
											size="sm"
											variant="ghost"
											className="h-6 w-6 p-0 text-fg-muted hover:text-danger"
											disabled={busy}
											aria-label={t("domains.failover.remove")}
											onClick={() => void handleRemove(index)}
										>
											<X className="h-3.5 w-3.5" />
										</Button>
									</div>
								</div>

								{tr && (
									<p className={`mt-1.5 flex items-center gap-1 text-xs ${tr.ok ? "text-success" : "text-danger"}`}>
										{tr.ok ? <Check className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
										<span>{tr.ok ? (tr.sentTo ? t("domains.failover.testEmailSent", { email: tr.sentTo }) : t("domains.failover.testOk")) : tr.error}</span>
									</p>
								)}
							</li>
						);
					})}
				</ul>
			)}

			{adding && (
				<div className="mt-3 rounded-lg border border-line bg-surface p-3 text-xs">
					<div className="mb-2.5 flex items-center justify-between gap-2">
						<div className="flex flex-wrap gap-1.5">
							<Button
								type="button"
								size="sm"
								variant={addMode === "smtp_custom" ? "default" : "outline"}
								className="text-xs"
								onClick={() => setAddMode("smtp_custom")}
							>
								{t("domains.failover.modeSmtp")}
							</Button>
							{availableNative.length > 0 && (
								<Button
									type="button"
									size="sm"
									variant={addMode === "provider" ? "default" : "outline"}
									className="text-xs"
									onClick={() => setAddMode("provider")}
								>
									{t("domains.failover.modeNative")}
								</Button>
							)}
						</div>
						<Button type="button" size="sm" variant="ghost" className="h-6 w-6 p-0" onClick={() => setAdding(false)}>
							<X className="h-3.5 w-3.5" />
						</Button>
					</div>

					{addMode === "provider" ? (
						<div className="flex flex-wrap items-center gap-2">
							{availableNative.map((item) => (
								<Button
									key={item.id}
									type="button"
									size="sm"
									variant={nativeProvider === item.id ? "default" : "outline"}
									className="text-xs"
									onClick={() => setNativeProvider(item.id)}
								>
									{item.label}
								</Button>
							))}
						</div>
					) : (
						<div className="space-y-2.5">
							<div className="flex flex-wrap gap-1.5">
								{RELAY_PRESETS.map((item) => (
									<Button
										key={item.id}
										type="button"
										size="sm"
										variant={preset === item.id ? "default" : "outline"}
										className="rounded-full text-xs"
										onClick={() => selectPreset(item.id)}
									>
										{item.name}
									</Button>
								))}
							</div>

							<div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
								<div>
									<label className="mb-1 block text-xs font-medium text-fg-muted">{t("domains.failover.label")}</label>
									<Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="SMTP2GO" className="h-8 text-xs" />
								</div>
								<div>
									<label className="mb-1 block text-xs font-medium text-fg-muted">{t("domains.failover.host")}</label>
									<Input value={hostname} onChange={(e) => setHostname(e.target.value)} placeholder="mail.smtp2go.com" className="h-8 text-xs" />
								</div>
								<div>
									<label className="mb-1 block text-xs font-medium text-fg-muted">{t("domains.failover.port")}</label>
									<Input value={port} onChange={(e) => setPort(e.target.value)} placeholder="587" className="h-8 text-xs" />
								</div>
								<div>
									<label className="mb-1 block text-xs font-medium text-fg-muted">{t("domains.failover.security")}</label>
									<div className="flex flex-wrap gap-1">
										{SECURITY_OPTIONS.map((opt) => (
											<Button
												key={opt.id}
												type="button"
												size="sm"
												variant={security === opt.id ? "default" : "outline"}
												className="h-8 px-2 text-xs"
												onClick={() => setSecurity(opt.id)}
											>
												{opt.label}
											</Button>
										))}
									</div>
								</div>
								<div>
									<label className="mb-1 block text-xs font-medium text-fg-muted">{t("domains.failover.username")}</label>
									<Input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="off" className="h-8 text-xs" />
								</div>
								<div>
									<label className="mb-1 block text-xs font-medium text-fg-muted">{t("domains.failover.password")}</label>
									<Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" className="h-8 text-xs" />
								</div>
							</div>

							{selectedPresetDef?.spfInclude && (
								<p className="text-xs text-fg-muted">
									SPF: <code className="rounded-md bg-surface-subtle px-1.5 py-0.5 font-mono">{selectedPresetDef.spfInclude}</code>
								</p>
							)}

							<div
								role="note"
								className={`flex items-start gap-2 rounded-lg border px-2.5 py-2 text-xs ${
									encryptionActive
										? "border-success-line bg-success-tint text-fg-secondary"
										: "border-warning-line bg-warning-tint text-warning"
								}`}
							>
								{encryptionActive ? (
									<Shield className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success-accent" />
								) : (
									<AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" />
								)}
								<span>
									{encryptionActive
										? t("domains.failover.envEncryptedHint")
										: t("domains.failover.envUnencryptedWarning")}
								</span>
							</div>
						</div>
					)}

					<div className="mt-3 flex justify-end gap-2">
						<Button type="button" size="sm" variant="ghost" onClick={() => setAdding(false)}>
							{t("domains.failover.cancel")}
						</Button>
						<Button type="button" size="sm" disabled={busy} onClick={() => void handleAdd()}>
							{busy ? t("domains.failover.saving") : t("domains.failover.save")}
						</Button>
					</div>
				</div>
			)}

			{atLimit && plan === "community" && (
				<p className="mt-2 text-xs text-fg-muted">
					{t("domains.failover.upgradeHint")}
				</p>
			)}

			{fallbacks.length > 0 && combinedSpf && (
				<div className="mt-2.5 rounded-lg border border-line bg-surface px-3 py-2 text-xs">
					<div className="flex flex-wrap items-center justify-between gap-2">
						<span className="font-medium text-fg">
							{t("domains.failover.spfSuggested")} · <span className="font-mono text-fg-muted">{spfIncludes.length} / 10 DNS lookups</span>
						</span>
						<Button type="button" size="sm" variant="outline" className="px-2 text-xs" onClick={() => void copySpf()}>
							{copiedSpf ? t("domains.failover.copied") : t("domains.failover.copySpf")}
						</Button>
					</div>
					<code className="mt-1.5 block break-all rounded-md bg-surface-subtle px-2 py-1 font-mono text-xs text-fg">
						{combinedSpf}
					</code>
				</div>
			)}

			{fallbacks.length > 0 && (
				<p className="mt-2 text-xs text-fg-muted">
					{t("domains.failover.dnsHint")}
				</p>
			)}

			{error && <p role="alert" className="mt-2 text-xs text-danger">{error}</p>}
		</div>
	);
}
