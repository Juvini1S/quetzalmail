import type { Translator } from "@/lib/i18n/utils";

export function escapeHtml(value: string): string {
	return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function buildPasswordResetEmail(
	t: Translator,
	{ email, appName, link, minutes }: { email: string; appName: string; link: string; minutes: number },
): { subject: string; text: string; html: string } {
	const subject = t("auth.resetMail.subject", { appName });
	const ignore = t("auth.resetMail.ignore");
	const instructions = t("auth.resetMail.instructions", { minutes });
	const safeApp = escapeHtml(appName);
	const safeLink = escapeHtml(link);
	const safeSubject = escapeHtml(subject);
	let logoUrl = "";
	try { logoUrl = `${new URL(link).origin}/icon-96.png?v=5`; } catch {}
	const logoCell = logoUrl
		? `<td style="padding-right:10px;vertical-align:middle;"><img src="${escapeHtml(logoUrl)}" alt="${safeApp}" width="32" height="32" style="display:block;border-radius:8px;" /></td>`
		: "";
	const safeIntro = t("auth.resetMail.intro", { email: `<strong>${escapeHtml(email)}</strong>`, appName: safeApp });

	const html = `<!doctype html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:32px 16px;background-color:#f4f4f4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#202020;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background-color:#ffffff;border:1px solid #e5e5e5;border-radius:16px;overflow:hidden;">
    <tr>
      <td style="padding:28px 32px 0 32px;">
        <table role="presentation" cellspacing="0" cellpadding="0">
          <tr>
            ${logoCell}
            <td style="vertical-align:middle;font-size:18px;font-weight:700;letter-spacing:-0.02em;color:#171717;">${safeApp}</td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:20px 32px 28px 32px;font-size:15px;line-height:1.6;color:#404040;">
        <p style="margin:0 0 14px 0;">${safeIntro}</p>
        <p style="margin:0 0 24px 0;">${escapeHtml(instructions)}</p>
        <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 24px 0;">
          <tr>
            <td style="border-radius:9999px;background-color:#059669;">
              <a href="${safeLink}" style="display:inline-block;padding:12px 24px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;">${safeSubject}</a>
            </td>
          </tr>
        </table>
        <p style="margin:0 0 8px 0;font-size:12px;color:#737373;word-break:break-all;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;">
          <a href="${safeLink}" style="color:#059669;text-decoration:underline;">${safeLink}</a>
        </p>
        <hr style="border:none;border-top:1px solid #ececec;margin:24px 0 16px 0;" />
        <p style="margin:0;font-size:12px;line-height:1.5;color:#737373;">${escapeHtml(ignore)}</p>
      </td>
    </tr>
  </table>
</body>
</html>`;

	return {
		subject,
		text: [
			t("auth.resetMail.intro", { email, appName }),
			"",
			instructions,
			link,
			"",
			ignore,
		].join("\n"),
		html,
	};
}

/**
 * The origin a reset link may point at. The link carries a live credential, so it must never come from
 * a header the requester controls. APP_URL wins. Without it, Workers still know their public origin
 * (the edge rejects other Host values), but the self-hosted server builds `request.url` from the Host
 * header, so there is no trusted origin and the caller must not send the mail.
 */
export function trustedResetOrigin(env: { APP_URL?: string; QUETZALMAIL_RUNTIME?: string }, requestUrl: string): string | null {
	const configured = env.APP_URL?.trim();
	if (configured) {
		try {
			return new URL(configured).origin;
		} catch {
			return null;
		}
	}
	if (env.QUETZALMAIL_RUNTIME === "node" || env.QUETZALMAIL_RUNTIME === "vercel") return null;
	return new URL(requestUrl).origin;
}
