import type { SendingProvider } from "@/lib/email/outbound-provider-types";

export type ActiveSendingProvider = Exclude<SendingProvider, "none">;

export type SmtpRelayPresetId = "smtp2go" | "bird" | "brevo" | "mailgun" | "postmark" | "custom";

export type SmtpRelaySecurity = "starttls" | "tls" | "none";

export type StoredNativeFallback = {
	id: string;
	kind: "provider";
	provider: ActiveSendingProvider;
	label?: string;
	enabled: boolean;
};

export type StoredCustomSmtpFallback = {
	id: string;
	kind: "smtp_custom";
	preset: SmtpRelayPresetId;
	label: string;
	hostname: string;
	port: number;
	security: SmtpRelaySecurity;
	username?: string;
	passwordEncrypted?: string;
	enabled: boolean;
};

export type StoredFallbackEntry = StoredNativeFallback | StoredCustomSmtpFallback;

export type PublicNativeFallback = {
	id: string;
	kind: "provider";
	provider: ActiveSendingProvider;
	label?: string;
	enabled: boolean;
};

export type PublicCustomSmtpFallback = {
	id: string;
	kind: "smtp_custom";
	preset: SmtpRelayPresetId;
	label: string;
	hostname: string;
	port: number;
	security: SmtpRelaySecurity;
	username?: string;
	hasPassword: boolean;
	enabled: boolean;
};

export type PublicFallbackEntry = PublicNativeFallback | PublicCustomSmtpFallback;

export type UpsertFallbackInput =
	| {
		id?: string;
		kind: "provider";
		provider: ActiveSendingProvider;
		label?: string;
		enabled?: boolean;
	}
	| {
		id?: string;
		kind: "smtp_custom";
		preset?: SmtpRelayPresetId;
		label: string;
		hostname: string;
		port: number;
		security: SmtpRelaySecurity;
		username?: string;
		password?: string;
		clearPassword?: boolean;
		enabled?: boolean;
	};

export type OutboundFailoverAttempt = {
	id: string;
	label: string;
	provider: ActiveSendingProvider;
	error?: string;
};

export type OutboundFailoverResult = {
	messageId: string;
	deliveredBy: string;
	deliveredProvider: ActiveSendingProvider;
	usedFallback: boolean;
	attempts: OutboundFailoverAttempt[];
};
