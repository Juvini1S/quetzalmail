import { getAccountPreferenceKey } from "@/lib/auth/account-path";

export type EmojiCategoryId = "recent" | "smileys" | "gestures" | "work" | "objects" | "symbols";

export type EmojiEntry = {
	emoji: string;
	category: Exclude<EmojiCategoryId, "recent">;
	keywords: string;
};

const RECENT_EMOJIS_KEY = "quetzalmail-recent-emojis";
const MAX_RECENT_EMOJIS = 16;

export const EMOJI_LIST: readonly EmojiEntry[] = [
	// Smileys
	{ emoji: "😀", category: "smileys", keywords: "smile happy feliz sonrisa alegre" },
	{ emoji: "😊", category: "smileys", keywords: "blush warm amable sonrisa gracias" },
	{ emoji: "😄", category: "smileys", keywords: "grin risa feliz content" },
	{ emoji: "😁", category: "smileys", keywords: "beam dientes sonrisa" },
	{ emoji: "😂", category: "smileys", keywords: "joy laugh jaja risa lol" },
	{ emoji: "🤣", category: "smileys", keywords: "rofl laugh carcajada jaja" },
	{ emoji: "😉", category: "smileys", keywords: "wink guino complicit" },
	{ emoji: "😍", category: "smileys", keywords: "love heart eyes encanta amor" },
	{ emoji: "🥳", category: "smileys", keywords: "party celebrate fiesta celebracion cumple" },
	{ emoji: "😎", category: "smileys", keywords: "cool lentes gafas genial" },
	{ emoji: "🤩", category: "smileys", keywords: "star struck wow asombroso" },
	{ emoji: "🤔", category: "smileys", keywords: "think pensar duda pregunta" },
	{ emoji: "🙂", category: "smileys", keywords: "slightly smiling cordial" },
	{ emoji: "😌", category: "smileys", keywords: "relieved alivio tranquilo" },
	{ emoji: "😅", category: "smileys", keywords: "sweat smile pena nervioso" },
	{ emoji: "😮", category: "smileys", keywords: "wow sorpresa" },
	{ emoji: "😢", category: "smileys", keywords: "sad cry triste" },
	{ emoji: "🙏", category: "smileys", keywords: "thanks please gracias por favor" },
	// Gestures
	{ emoji: "👍", category: "gestures", keywords: "thumbs up ok bien listo aprobado" },
	{ emoji: "👎", category: "gestures", keywords: "thumbs down no mal" },
	{ emoji: "👏", category: "gestures", keywords: "clap bravo aplauso felicidades" },
	{ emoji: "🙌", category: "gestures", keywords: "hooray celebrate excelente" },
	{ emoji: "🤝", category: "gestures", keywords: "handshake acuerdo trato negocio" },
	{ emoji: "👋", category: "gestures", keywords: "wave hola saludo adios" },
	{ emoji: "✌️", category: "gestures", keywords: "peace paz victoria" },
	{ emoji: "👌", category: "gestures", keywords: "ok perfecto bien" },
	{ emoji: "💪", category: "gestures", keywords: "strong fuerza animo" },
	{ emoji: "🤞", category: "gestures", keywords: "crossed fingers suerte" },
	{ emoji: "👀", category: "gestures", keywords: "eyes mirando revisar ojo" },
	{ emoji: "🫡", category: "gestures", keywords: "salute entendido ordenes" },
	// Work & communication
	{ emoji: "📧", category: "work", keywords: "email correo mensaje" },
	{ emoji: "📎", category: "work", keywords: "paperclip adjunto archivo" },
	{ emoji: "📅", category: "work", keywords: "calendar calendario reunion fecha" },
	{ emoji: "📌", category: "work", keywords: "pin fijar importante" },
	{ emoji: "📝", category: "work", keywords: "memo nota documento borrador" },
	{ emoji: "📄", category: "work", keywords: "page document factura pdf" },
	{ emoji: "📊", category: "work", keywords: "chart reporte grafico estadistica" },
	{ emoji: "💼", category: "work", keywords: "briefcase trabajo negocio oficina" },
	{ emoji: "💻", category: "work", keywords: "laptop computadora codigo dev" },
	{ emoji: "📱", category: "work", keywords: "phone movil celular llamada" },
	{ emoji: "🚀", category: "work", keywords: "rocket launch lanzar deploy rapido" },
	{ emoji: "💡", category: "work", keywords: "idea foco consejo tip" },
	{ emoji: "🔒", category: "work", keywords: "lock seguridad privado candado" },
	{ emoji: "🔑", category: "work", keywords: "key clave licencia acceso" },
	{ emoji: "🧾", category: "work", keywords: "receipt factura recibo pago" },
	{ emoji: "💳", category: "work", keywords: "card tarjeta pago cobro" },
	// Objects & celebration
	{ emoji: "🎉", category: "objects", keywords: "tada fiesta celebracion exito" },
	{ emoji: "✨", category: "objects", keywords: "sparkles brillo nuevo magia" },
	{ emoji: "🔥", category: "objects", keywords: "fire fuego genial top" },
	{ emoji: "⭐", category: "objects", keywords: "star estrella destacado favorito" },
	{ emoji: "🏆", category: "objects", keywords: "trophy premio logro" },
	{ emoji: "☕", category: "objects", keywords: "coffee cafe pausa reunion" },
	{ emoji: "🎯", category: "objects", keywords: "target meta objetivo" },
	{ emoji: "⏰", category: "objects", keywords: "alarm recordatorio hora tiempo" },
	{ emoji: "🌍", category: "objects", keywords: "globe mundo global web" },
	{ emoji: "📦", category: "objects", keywords: "package paquete envio entrega" },
	{ emoji: "🛠️", category: "objects", keywords: "tools herramientas soporte fix" },
	{ emoji: "⚡", category: "objects", keywords: "zap rapido energia" },
	// Symbols
	{ emoji: "✅", category: "symbols", keywords: "check done listo aprobado si" },
	{ emoji: "❌", category: "symbols", keywords: "cross no error cancelar" },
	{ emoji: "⚠️", category: "symbols", keywords: "warning alerta cuidado aviso" },
	{ emoji: "ℹ️", category: "symbols", keywords: "info informacion detalle" },
	{ emoji: "❓", category: "symbols", keywords: "question pregunta duda" },
	{ emoji: "❗", category: "symbols", keywords: "exclamation urgente importante" },
	{ emoji: "💚", category: "symbols", keywords: "green heart corazon verde quetzal" },
	{ emoji: "❤️", category: "symbols", keywords: "red heart corazon amor" },
	{ emoji: "💙", category: "symbols", keywords: "blue heart corazon azul" },
	{ emoji: "➡️", category: "symbols", keywords: "arrow flecha siguiente" },
	{ emoji: "🔄", category: "symbols", keywords: "sync actualizar renovar" },
	{ emoji: "💯", category: "symbols", keywords: "100 cien perfecto" },
];

function normalizeQuery(text: string): string {
	return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

export function filterEmojis(query: string, category: EmojiCategoryId, recents: string[]): string[] {
	const normalized = normalizeQuery(query);
	if (normalized) {
		return EMOJI_LIST
			.filter((entry) => normalizeQuery(entry.keywords).includes(normalized) || entry.emoji === normalized)
			.map((entry) => entry.emoji);
	}
	if (category === "recent") return recents;
	return EMOJI_LIST.filter((entry) => entry.category === category).map((entry) => entry.emoji);
}

export function readRecentEmojis(): string[] {
	if (typeof window === "undefined") return [];
	try {
		const raw = localStorage.getItem(getAccountPreferenceKey(RECENT_EMOJIS_KEY));
		if (!raw) return [];
		const parsed = JSON.parse(raw);
		return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string").slice(0, MAX_RECENT_EMOJIS) : [];
	} catch {
		return [];
	}
}

export function rememberRecentEmoji(emoji: string): string[] {
	const next = [emoji, ...readRecentEmojis().filter((item) => item !== emoji)].slice(0, MAX_RECENT_EMOJIS);
	try {
		localStorage.setItem(getAccountPreferenceKey(RECENT_EMOJIS_KEY), JSON.stringify(next));
	} catch {
		// Private browsing or blocked storage.
	}
	return next;
}
