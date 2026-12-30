"use client";

import { InfoHint } from "@/design-system";
import { SettingsHeading } from "@/components/settings/settings-heading";
import { useLanguage } from "@/components/language-provider";
import { PasswordSettings } from "@/components/settings/password-settings";
import { PasskeySettings } from "@/components/settings/passkey-settings";
import { OidcSettings } from "@/components/settings/oidc-settings";
import { TwoStepSettings } from "@/components/settings/two-step-settings";
import { WebSessionsSettings } from "@/components/settings/web-sessions-settings";
import { DeviceSettings } from "@/components/settings/device-settings";

export default function SecuritySettingsPage() {
	const { t } = useLanguage();
	return <div className="space-y-8 pb-4">
		<section className="space-y-4">
			<SettingsHeading title={t("settingsPage.security.title")} description={t("settingsPage.security.description")} />
			<div className="space-y-12">
			<div data-setting-section="" className="space-y-6">
				<div>
					<h2 className="text-lg font-semibold text-fg">{t("signIn.methodsTitle")}</h2>
					<p className="mt-1 text-sm text-fg-muted">{t("signIn.methodsDescription")} <InfoHint text={t("signIn.methodsDescriptionInfo")} /></p>
				</div>
				<div data-setting-section="" className="space-y-4">
					<h3 className="text-sm font-semibold text-fg">{t("signIn.passwordTitle")}</h3>
					<PasswordSettings />
				</div>
				<div id="passkeys" data-setting-section="" className="scroll-mt-6 space-y-4 border-t border-line-subtle pt-6">
					<div>
						<h3 className="text-sm font-semibold text-fg">{t("passkey.settingsTitle")}</h3>
						<p className="mt-1 text-sm text-fg-muted">{t("passkey.settingsDescription")}</p>
					</div>
					<PasskeySettings />
				</div>
				<div id="single-sign-on" data-setting-section="" className="scroll-mt-6 space-y-4 border-t border-line-subtle pt-6">
					<OidcSettings />
				</div>
			</div>
			<div data-setting-section="">
				<TwoStepSettings />
			</div>
			<div data-setting-section="" className="space-y-4">
				<div>
					<h2 className="text-lg font-semibold text-fg">{t("settingsPage.security.sessions")}</h2>
					<p className="mt-1 text-sm text-fg-muted">{t("settingsPage.security.sessionsDescription")}</p>
				</div>
				<WebSessionsSettings />
			</div>
			<div data-setting-section="" className="space-y-4">
				<div>
					<h2 className="text-lg font-semibold text-fg">{t("settingsPage.security.devices")}</h2>
					<p className="mt-1 text-sm text-fg-muted">{t("settingsPage.security.devicesDescription")} <InfoHint text={t("settingsPage.security.devicesDescriptionInfo")} /></p>
				</div>
				<DeviceSettings />
			</div>
			</div>
		</section>
	</div>;
}
