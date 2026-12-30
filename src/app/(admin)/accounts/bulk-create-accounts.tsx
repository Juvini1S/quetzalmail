"use client";

import { useState } from "react";
import { Plus, X } from "@/components/icons";
import { useLanguage } from "@/components/language-provider";
import { Button, Input, Label, Select } from "@/design-system";
import { authFetch } from "@/lib/auth/client";
import type { Domain } from "./types";

type BulkRow = {
	id: string;
	username: string;
	password: string;
	name: string;
	role: "user" | "admin";
	status?: "pending" | "ok" | "error";
	error?: string;
};

type Props = {
	domains: Domain[];
	defaultDomainId: string;
	canChooseRole: boolean;
	onDone: () => Promise<void>;
	onClose: () => void;
};

function makeRow(): BulkRow {
	return { id: crypto.randomUUID(), username: "", password: "", name: "", role: "user" };
}

function parseCsvLines(text: string): BulkRow[] {
	const lines = text
		.split(/\r?\n/)
		.map((line) => line.trim())
		.filter(Boolean);
	const rows: BulkRow[] = [];
	for (let i = 0; i < lines.length; i += 1) {
		const cols = lines[i].split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
		if (i === 0 && cols[0]?.toLowerCase() === "username") continue;
		const [username = "", password = "", name = "", roleRaw = "user"] = cols;
		if (!username) continue;
		const role = roleRaw.toLowerCase() === "admin" ? "admin" : "user";
		rows.push({ id: crypto.randomUUID(), username, password, name, role });
	}
	return rows;
}

export function BulkCreateAccounts({ domains, defaultDomainId, canChooseRole, onDone, onClose }: Props) {
	const { t } = useLanguage();
	const [domainId, setDomainId] = useState(defaultDomainId);
	const [rows, setRows] = useState<BulkRow[]>([makeRow(), makeRow()]);
	const [running, setRunning] = useState(false);
	const [summary, setSummary] = useState<string | null>(null);

	function updateRow(id: string, patch: Partial<BulkRow>) {
		setRows((prev) => prev.map((row) => (row.id === id ? { ...row, ...patch, status: undefined, error: undefined } : row)));
	}

	function removeRow(id: string) {
		setRows((prev) => (prev.length > 1 ? prev.filter((row) => row.id !== id) : prev));
	}

	function downloadTemplate() {
		const csv = "username,password,name,role\njuan,ClaveSegura2026!,Juan Perez,user\nsoporte,ClaveSegura2026!,Equipo Soporte,user\n";
		const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = "quetzalmail-users-template.csv";
		a.click();
		URL.revokeObjectURL(url);
	}

	async function handleCsvFile(event: React.ChangeEvent<HTMLInputElement>) {
		const file = event.target.files?.[0];
		if (!file) return;
		const text = await file.text();
		const parsed = parseCsvLines(text);
		if (parsed.length > 0) setRows(parsed.slice(0, 50));
		event.target.value = "";
	}

	async function submitAll(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!domainId) return;
		const validRows = rows.filter((r) => r.username.trim().length > 0);
		if (validRows.length === 0) return;

		setRunning(true);
		setSummary(null);
		let created = 0;
		let failed = 0;

		for (const row of validRows) {
			if (row.status === "ok") continue;
			setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, status: "pending", error: undefined } : r)));
			try {
				const res = await authFetch("/api/accounts", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						username: row.username.trim(),
						domainId,
						password: row.password,
						name: row.name.trim() || undefined,
						role: canChooseRole ? row.role : "user",
						useAllDomains: false,
						aliases: [],
					}),
				});
				const data = (await res.json()) as { error?: string };
				if (!res.ok) throw new Error(typeof data.error === "string" ? data.error : t("accounts.createFailed"));
				created += 1;
				setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, status: "ok" } : r)));
			} catch (err) {
				failed += 1;
				const errText = err instanceof Error ? err.message : t("accounts.createFailed");
				setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, status: "error", error: errText } : r)));
			}
		}

		setRunning(false);
		await onDone();
		if (failed === 0 && created > 0) {
			onClose();
		} else {
			setSummary(t("accounts.bulk.summary", { created, failed }));
		}
	}

	return (
		<form onSubmit={submitAll} className="space-y-4">
			<div className="flex flex-wrap items-end justify-between gap-3">
				<div className="min-w-48 flex-1 space-y-1.5">
					<Label htmlFor="bulk-domain">{t("accounts.domain")}</Label>
					<Select
						id="bulk-domain"
						value={domainId}
						onChange={(e) => setDomainId(e.target.value)}
						className="text-sm"
						required
					>
						<option value="">{t("accounts.selectDomain")}</option>
						{domains.map((d) => <option key={d.id} value={d.id}>{d.hostname}</option>)}
					</Select>
				</div>
				<div className="flex flex-wrap items-center gap-2">
					<Button type="button" size="sm" variant="outline" disabled={running} onClick={downloadTemplate} className="text-xs">
						{t("accounts.bulk.downloadTemplate")}
					</Button>
					<label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-line bg-surface px-3 py-2 text-xs font-medium text-fg hover:bg-surface-muted">
						<span>{t("accounts.bulk.importCsv")}</span>
						<input type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => void handleCsvFile(e)} disabled={running} />
					</label>
				</div>
			</div>

			<p className="text-xs text-fg-muted">{t("accounts.bulk.csvHint")}</p>

			<div className="max-h-72 space-y-2 overflow-y-auto pr-1">
				{rows.map((row) => (
					<div key={row.id} className="rounded-xl border border-line bg-surface-subtle p-2.5">
						<div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
							<div className="sm:col-span-4">
								<Input
									value={row.username}
									onChange={(e) => updateRow(row.id, { username: e.target.value })}
									placeholder={t("accounts.username")}
									disabled={running || row.status === "ok"}
									className="h-8 text-xs"
									required
								/>
							</div>
							<div className="sm:col-span-4">
								<Input
									type="password"
									minLength={8}
									value={row.password}
									onChange={(e) => updateRow(row.id, { password: e.target.value })}
									placeholder={t("auth.password")}
									disabled={running || row.status === "ok"}
									className="h-8 text-xs"
									required
								/>
							</div>
							<div className="sm:col-span-3">
								<Input
									value={row.name}
									onChange={(e) => updateRow(row.id, { name: e.target.value })}
									placeholder={t("accounts.bulk.displayName")}
									disabled={running || row.status === "ok"}
									className="h-8 text-xs"
								/>
							</div>
							<div className="flex items-center justify-end sm:col-span-1">
								<Button
									type="button"
									size="sm"
									variant="ghost"
									className="h-8 w-8 p-0 text-fg-muted hover:text-danger"
									disabled={running || rows.length <= 1}
									onClick={() => removeRow(row.id)}
									aria-label={t("accounts.bulk.removeRow")}
								>
									<X className="h-3.5 w-3.5" />
								</Button>
							</div>
						</div>
						{row.status === "ok" && <p className="mt-1 text-xs text-success">{t("accounts.bulk.createdRow")}</p>}
						{row.status === "error" && <p className="mt-1 text-xs text-danger">{row.error}</p>}
					</div>
				))}
			</div>

			<div className="flex flex-wrap items-center justify-between gap-2">
				<Button
					type="button"
					size="sm"
					variant="outline"
					disabled={running || rows.length >= 50}
					onClick={() => setRows((prev) => [...prev, makeRow()])}
					className="gap-1 text-xs"
				>
					<Plus className="h-3.5 w-3.5" />
					{t("accounts.bulk.addRow")}
				</Button>
				<Button type="submit" disabled={running || !domainId}>
					{running ? t("accounts.creating") : t("accounts.bulk.createAll", { count: rows.filter((r) => r.username.trim()).length })}
				</Button>
			</div>

			{summary && <p className="text-xs text-fg-muted">{summary}</p>}
		</form>
	);
}
