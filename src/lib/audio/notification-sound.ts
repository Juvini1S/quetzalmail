import { getAccountPreferenceKey } from "@/lib/auth/account-path";

export const NOTIFICATION_SOUND_STORAGE_KEY = "quetzalmail-notification-sound";
export const NOTIFICATION_SOUND_CHANGED_EVENT = "quetzalmail:notification-sound-changed";

export function isNotificationSoundEnabled(): boolean {
	if (typeof window === "undefined") return false;
	try {
		return window.localStorage.getItem(getAccountPreferenceKey(NOTIFICATION_SOUND_STORAGE_KEY)) === "true";
	} catch {
		return false;
	}
}

export function setNotificationSoundEnabled(enabled: boolean): void {
	if (typeof window === "undefined") return;
	try {
		const key = getAccountPreferenceKey(NOTIFICATION_SOUND_STORAGE_KEY);
		if (enabled) window.localStorage.setItem(key, "true");
		else window.localStorage.removeItem(key);
	} catch {
		// Private browsing or blocked storage.
	}
	window.dispatchEvent(new CustomEvent(NOTIFICATION_SOUND_CHANGED_EVENT, { detail: enabled }));
}

type AudioContextConstructor = typeof AudioContext;

function getAudioContextConstructor(): AudioContextConstructor | null {
	if (typeof window === "undefined") return null;
	const win = window as typeof window & {
		AudioContext?: AudioContextConstructor;
		webkitAudioContext?: AudioContextConstructor;
	};
	return win.AudioContext ?? win.webkitAudioContext ?? null;
}

/**
 * Plays a gentle, zero-asset two-note chime via the Web Audio API.
 * Safe no-op when AudioContext is unavailable or blocked by autoplay policy.
 */
export function playNewMailChime(): boolean {
	const Ctor = getAudioContextConstructor();
	if (!Ctor) return false;
	try {
		const ctx = new Ctor();
		const now = ctx.currentTime;
		const notes = [
			{ freq: 659.25, start: 0, duration: 0.16, peak: 0.1 }, // E5
			{ freq: 987.77, start: 0.1, duration: 0.24, peak: 0.09 }, // B5
		];

		for (const note of notes) {
			const osc = ctx.createOscillator();
			const gain = ctx.createGain();
			osc.type = "sine";
			osc.frequency.setValueAtTime(note.freq, now + note.start);

			gain.gain.setValueAtTime(0.0001, now + note.start);
			gain.gain.exponentialRampToValueAtTime(note.peak, now + note.start + 0.018);
			gain.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.duration);

			osc.connect(gain);
			gain.connect(ctx.destination);
			osc.start(now + note.start);
			osc.stop(now + note.start + note.duration + 0.02);
		}

		window.setTimeout(() => {
			void ctx.close().catch(() => {});
		}, 480);
		return true;
	} catch {
		return false;
	}
}
