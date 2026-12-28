"use client";

import { useState } from "react";
import { Button, SettingRow, Skeleton, Textarea } from "@/design-system";
import { useLanguage } from "@/components/language-provider";
import { useSelectedMailbox } from "@/components/mailbox-provider";
import { RichTextEditor } from "@/components/compose/rich-text-editor";
import { isHtmlSignature, textToHtml } from "@/components/compose/rich-text-utils";
import { EmailHtmlRenderer } from "@/components/messages/email-html-renderer";
import { cn } from "@/lib/utils";
import { updateMailboxSignature } from "./utils";

function signatureToEditorHtml(value: string): string {
	if (!value.trim()) return "";
	return isHtmlSignature(value) ? value : textToHtml(value);
}

export function MailboxSignatureForm() {
	const { t } = useLanguage();
	const { selectedMailbox, isLoading } = useSelectedMailbox();

	if (isLoading) return <Skeleton className="h-14 w-full" />;
	if (!selectedMailbox) return <p className="text-sm text-fg-muted">{t("settings.signature.selectInbox")}</p>;

	return <MailboxSignatureEditor key={selectedMailbox.id} />;
}

function MailboxSignatureEditor() {
	const { t } = useLanguage();
	const { selectedMailbox, setSelectedMailbox } = useSelectedMailbox();
	const mailbox = selectedMailbox!;
	const savedSignature = mailbox.signature ?? "";
	const address = `${mailbox.localPart}@${mailbox.hostname}`;
	const canManage = mailbox.permission === "full_access";

	const [mode, setMode] = useState<"visual" | "html">("visual");
	const [draft, setDraft] = useState<string>(() => signatureToEditorHtml(savedSignature));
	const [saving, setSaving] = useState(false);
	const [savedNotice, setSavedNotice] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const normalizedInitial = signatureToEditorHtml(savedSignature);
	const isDirty = draft.trim() !== normalizedInitial.trim() && draft.trim() !== savedSignature.trim();

	async function handleSave() {
		if (!canManage || saving) return;
		setSaving(true);
		setError(null);
		setSavedNotice(false);
		try {
			const saved = await updateMailboxSignature(mailbox.id, draft);
			setSelectedMailbox({ ...mailbox, signature: saved });
			setDraft(mode === "visual" ? signatureToEditorHtml(saved) : saved);
			setSavedNotice(true);
		} catch (saveError) {
			setError(saveError instanceof Error ? saveError.message : t("settings.signature.saveFailed"));
		} finally {
			setSaving(false);
		}
	}

	function handleReset() {
		setDraft(mode === "visual" ? signatureToEditorHtml(savedSignature) : savedSignature);
		setError(null);
		setSavedNotice(false);
	}

	return (
		<SettingRow
			label={t("settings.signature.for", { address })}
			description={canManage ? t("settings.signature.hint") : t("settings.signature.needFullAccess")}
			info={canManage ? t("settings.signature.hintInfo") : undefined}
			wide
		>
			<div className="space-y-3">
				<div className="flex flex-wrap items-center justify-between gap-2">
					<div role="tablist" aria-label={t("settings.signature.editorMode")} className="inline-flex rounded-lg border border-line bg-surface-subtle p-0.5 text-xs">
						<button
							type="button"
							role="tab"
							aria-selected={mode === "visual"}
							onClick={() => {
								setMode("visual");
								setDraft((current) => signatureToEditorHtml(current));
							}}
							className={cn(
								"rounded-md px-2.5 py-1 font-medium transition-colors",
								mode === "visual" ? "bg-surface text-fg shadow-2xs" : "text-fg-muted hover:text-fg",
							)}
						>
							{t("settings.signature.visualMode")}
						</button>
						<button
							type="button"
							role="tab"
							aria-selected={mode === "html"}
							onClick={() => setMode("html")}
							className={cn(
								"rounded-md px-2.5 py-1 font-medium transition-colors",
								mode === "html" ? "bg-surface text-fg shadow-2xs" : "text-fg-muted hover:text-fg",
							)}
						>
							{t("settings.signature.htmlMode")}
						</button>
					</div>
					{canManage && (
						<div className="flex items-center gap-2">
							{savedNotice && !isDirty && (
								<span role="status" className="text-xs font-medium text-accent-strong">
									{t("settings.signature.saved")}
								</span>
							)}
							{isDirty && (
								<Button type="button" variant="ghost" size="sm" disabled={saving} onClick={handleReset}>
									{t("common.cancel")}
								</Button>
							)}
							<Button type="button" size="sm" disabled={saving || !isDirty} onClick={() => void handleSave()}>
								{saving ? t("common.saving") : t("common.save")}
							</Button>
						</div>
					)}
				</div>

				{mode === "visual" ? (
					<div className="overflow-hidden rounded-xl border border-line bg-surface">
						<RichTextEditor
							id="mailboxSignature"
							value={draft}
							onChange={(next) => {
								setDraft(next);
								setSavedNotice(false);
							}}
							disabled={!canManage || saving}
							placeholder={t("settings.signature.placeholder")}
							editableClassName="min-h-24"
							toolbarClassName="py-2"
						/>
					</div>
				) : (
					<div className="space-y-3">
						<Textarea
							id="mailboxSignature"
							rows={6}
							value={draft}
							onChange={(event) => {
								setDraft(event.target.value);
								setSavedNotice(false);
							}}
							disabled={!canManage || saving}
							placeholder={t("settings.signature.placeholder")}
							className="font-mono text-xs"
						/>
						{draft.trim() && (
							<div className="space-y-1.5">
								<p className="text-xs font-medium text-fg-muted">{t("settings.signature.preview")}</p>
								<EmailHtmlRenderer
									className="rounded-xl border border-line bg-surface p-4 text-sm text-fg"
									html={isHtmlSignature(draft) ? draft : textToHtml(draft)}
									dense
								/>
							</div>
						)}
					</div>
				)}
				{error && <p role="alert" className="text-xs text-danger">{error}</p>}
			</div>
		</SettingRow>
	);
}
