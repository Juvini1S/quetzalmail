"use client";

import React, { createContext, useCallback, useContext, useState, useMemo } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Inbox,
  Star,
  Clock,
  Send,
  FileText,
  FileType,
  Archive,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  MailPlus,
  Settings,
  HelpCircle,
  Sun,
  Moon,
  Palette,
  LayoutGrid,
  CalendarDays,
  HardDrive,
  Users,
  Video,
  CalendarClock,
  UserRound,
} from "@/components/icons";
import { useLanguage } from "@/components/language-provider";
import { useCompose } from "@/components/compose/compose-context";
import { useOptionalSelectedMailbox } from "@/components/mailbox-provider";
import { parseAccountIndexFromPath, withAccountPrefix } from "@/lib/auth/account-path";
import { saveThemePreference } from "@/components/theme-utils";
import { ACCENT_OPTIONS, saveAccentColor } from "@/components/theme-accent-utils";
import { useListDensity } from "@/components/messages/use-list-density";
import { useReaderFontSize } from "@/components/messages/use-reader-font-size";
import { useShowSenderAvatars } from "@/components/messages/use-show-sender-avatars";
import { useVisibleApps } from "@/plugins/use-visible-apps";
import type { MenuApp } from "@/lib/apps/availability-utils";
import type { TranslationKey } from "@/lib/i18n/types";
import type { ShortcutDefinition, CommandItem } from "./types";
import { useHotkeys } from "./use-hotkeys";
import { CommandPalette } from "./command-palette";
import { ShortcutsHelpDialog } from "./shortcuts-help-dialog";
import { useShortcutsEnabled } from "./use-shortcuts-enabled";

const PALETTE_APPS: MenuApp[] = [
  { id: "app-calendar", href: "/calendar", labelKey: "account.calendar", icon: "", menu: true, order: 20 },
  { id: "app-booking", href: "/booking", labelKey: "calendar.bookings", icon: "", menu: true, order: 30 },
  { id: "app-drive", href: "/drive", labelKey: "account.drive", icon: "", menu: true, order: 40 },
  { id: "app-contacts", href: "/contacts", labelKey: "navigation.contacts", icon: "", menu: true, order: 50 },
  { id: "app-calls", href: "/calls", labelKey: "videoCalls.page.title", icon: "", menu: true, order: 60 },
];

const APP_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  "app-calendar": CalendarDays,
  "app-booking": CalendarClock,
  "app-drive": HardDrive,
  "app-contacts": Users,
  "app-calls": Video,
};

interface ShortcutsContextValue {
  shortcutsEnabled: boolean;
  shortcutsPreferenceLoading: boolean;
  shortcutsPreferenceError: string | null;
  setShortcutsEnabled: (enabled: boolean) => Promise<void>;
  openCommandPalette: () => void;
  closeCommandPalette: () => void;
  openHelpModal: () => void;
  closeHelpModal: () => void;
  registerShortcut: (shortcut: ShortcutDefinition) => void;
  registerCommand: (command: CommandItem) => void;
  shortcuts: ShortcutDefinition[];
  commands: CommandItem[];
}

const ShortcutsContext = createContext<ShortcutsContextValue | null>(null);

export function useShortcuts() {
  const ctx = useContext(ShortcutsContext);
  if (!ctx) {
    throw new Error("useShortcuts must be used within a ShortcutsProvider");
  }
  return ctx;
}

export function useOptionalShortcuts() {
  return useContext(ShortcutsContext);
}

export function ShortcutsProvider({
  children,
  extraShortcuts = [],
  extraCommands = [],
}: {
  children: React.ReactNode;
  extraShortcuts?: ShortcutDefinition[];
  extraCommands?: CommandItem[];
}) {
  const { t } = useLanguage();
  const router = useRouter();
  const pathname = usePathname();
  const accountIndex = parseAccountIndexFromPath(pathname);
  const go = useCallback(
    (path: string) => router.push(withAccountPrefix(path, accountIndex)),
    [router, accountIndex],
  );
  const { openComposer } = useCompose();
  const mailboxCtx = useOptionalSelectedMailbox();
  const [, setListDensity] = useListDensity();
  const [, setReaderFontSize] = useReaderFontSize();
  const [showSenderAvatars, setShowSenderAvatars] = useShowSenderAvatars();
  const visibleApps = useVisibleApps() ?? PALETTE_APPS;
  const {
    enabled: shortcutsEnabled,
    error: shortcutsPreferenceError,
    isLoading: shortcutsPreferenceLoading,
    setEnabled: setShortcutsEnabled,
  } = useShortcutsEnabled();

  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isHelpModalOpen, setIsHelpModalOpen] = useState(false);
  const [customShortcuts, setCustomShortcuts] = useState<ShortcutDefinition[]>(extraShortcuts);
  const [customCommands, setCustomCommands] = useState<CommandItem[]>(extraCommands);

  const openCommandPalette = () => {
    if (shortcutsEnabled && !shortcutsPreferenceLoading) setIsCommandPaletteOpen(true);
  };
  const closeCommandPalette = () => setIsCommandPaletteOpen(false);
  const openHelpModal = () => {
    if (shortcutsEnabled && !shortcutsPreferenceLoading) setIsHelpModalOpen(true);
  };
  const closeHelpModal = () => setIsHelpModalOpen(false);

  const registerShortcut = (shortcut: ShortcutDefinition) => {
    setCustomShortcuts((prev) => {
      const idx = prev.findIndex((s) => s.key === shortcut.key);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = shortcut;
        return next;
      }
      return [...prev, shortcut];
    });
  };

  const registerCommand = (command: CommandItem) => {
    setCustomCommands((prev) => {
      const idx = prev.findIndex((c) => c.id === command.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = command;
        return next;
      }
      return [...prev, command];
    });
  };

  // Base navigation and global shortcuts
  const baseShortcuts = useMemo<ShortcutDefinition[]>(() => {
    return [
      {
        key: "k",
        modifiers: ["meta", "ctrl"],
        label: t("shortcut.commandPalette"),
        category: "General",
        action: () => setIsCommandPaletteOpen((prev) => !prev),
      },
      {
        key: "?",
        label: t("shortcut.cheatSheet"),
        category: "General",
        action: () => setIsHelpModalOpen((prev) => !prev),
      },
      {
        key: "c",
        label: t("shortcut.compose"),
        category: "Composing",
        action: () => openComposer(),
      },
      {
        key: "/",
        label: t("shortcut.searchMail"),
        category: "Navigation",
        action: () => {
          const searchInput = document.querySelector<HTMLInputElement>(
            'input[data-mail-search-input]'
          );
          if (searchInput) {
            searchInput.focus();
            searchInput.select();
          }
        },
      },
      {
        key: "g i",
        label: t("shortcut.goInbox"),
        category: "Navigation",
        action: () => go("/inbox"),
      },
      {
        key: "g s",
        label: t("shortcut.goStarred"),
        category: "Navigation",
        action: () => go("/starred"),
      },
      {
        key: "g z",
        label: t("shortcut.goSnoozed"),
        category: "Navigation",
        action: () => go("/snoozed"),
      },
      {
        key: "g t",
        label: t("shortcut.goSent"),
        category: "Navigation",
        action: () => go("/sent"),
      },
      {
        key: "g d",
        label: t("shortcut.goDrafts"),
        category: "Navigation",
        action: () => go("/drafts"),
      },
      {
        key: "g a",
        label: t("shortcut.goArchived"),
        category: "Navigation",
        action: () => go("/archived"),
      },
      {
        key: "g !",
        label: t("shortcut.goSpam"),
        category: "Navigation",
        action: () => go("/spam"),
      },
      {
        key: "g x",
        label: t("shortcut.goTrash"),
        category: "Navigation",
        action: () => go("/trash"),
      },
      {
        key: "escape",
        label: t("shortcut.dismiss"),
        category: "General",
        action: () => {
          setIsCommandPaletteOpen(false);
          setIsHelpModalOpen(false);
        },
      },
      ...customShortcuts,
    ];
  }, [go, openComposer, customShortcuts, t]);

  useHotkeys(baseShortcuts, { enabled: shortcutsEnabled && !shortcutsPreferenceLoading });

  // Base Command Palette actions
  const allCommands = useMemo<CommandItem[]>(() => {
    const builtins: CommandItem[] = [
      {
        id: "compose",
        title: t("palette.composeTitle"),
        subtitle: t("palette.composeSubtitle"),
        category: "Actions",
        icon: MailPlus,
        shortcut: "c",
        keywords: ["compose", "redactar", "new email", "correo nuevo"],
        perform: () => openComposer(),
      },
      {
        id: "nav-inbox",
        title: t("shortcut.goInbox"),
        category: "Navigation",
        icon: Inbox,
        shortcut: "g i",
        keywords: ["inbox", "recibidos"],
        perform: () => go("/inbox"),
      },
      {
        id: "nav-starred",
        title: t("shortcut.goStarred"),
        category: "Navigation",
        icon: Star,
        shortcut: "g s",
        keywords: ["starred", "destacados"],
        perform: () => go("/starred"),
      },
      {
        id: "nav-snoozed",
        title: t("shortcut.goSnoozed"),
        category: "Navigation",
        icon: Clock,
        shortcut: "g z",
        keywords: ["snoozed", "pospuestos"],
        perform: () => go("/snoozed"),
      },
      {
        id: "nav-sent",
        title: t("shortcut.goSent"),
        category: "Navigation",
        icon: Send,
        shortcut: "g t",
        keywords: ["sent", "enviados"],
        perform: () => go("/sent"),
      },
      {
        id: "nav-drafts",
        title: t("shortcut.goDrafts"),
        category: "Navigation",
        icon: FileText,
        shortcut: "g d",
        keywords: ["drafts", "borradores"],
        perform: () => go("/drafts"),
      },
      {
        id: "nav-archived",
        title: t("shortcut.goArchived"),
        category: "Navigation",
        icon: Archive,
        shortcut: "g a",
        keywords: ["archived", "archivados"],
        perform: () => go("/archived"),
      },
      {
        id: "nav-spam",
        title: t("shortcut.goSpam"),
        category: "Navigation",
        icon: ShieldAlert,
        shortcut: "g !",
        keywords: ["spam"],
        perform: () => go("/spam"),
      },
      {
        id: "nav-trash",
        title: t("shortcut.goTrash"),
        category: "Navigation",
        icon: Trash2,
        shortcut: "g x",
        keywords: ["trash", "papelera"],
        perform: () => go("/trash"),
      },
    ];

    // Enabled workspace apps
    for (const app of visibleApps) {
      if (app.id === "app-email") continue;
      builtins.push({
        id: `nav-app-${app.id}`,
        title: t(app.labelKey as TranslationKey),
        subtitle: t("account.apps"),
        category: "Navigation",
        icon: APP_ICONS[app.id] ?? LayoutGrid,
        keywords: [app.id.replace("app-", ""), app.href.slice(1)],
        perform: () => go(app.href),
      });
    }
    builtins.push({
      id: "nav-launcher",
      title: t("apps.launcher"),
      category: "Navigation",
      icon: LayoutGrid,
      keywords: ["launcher", "apps", "aplicaciones"],
      perform: () => go("/launch"),
    });

    // Mailboxes + Unified Inbox switching
    if (mailboxCtx && mailboxCtx.mailboxes.length > 0) {
      if (mailboxCtx.mailboxes.length > 1) {
        builtins.push({
          id: "mailbox-all",
          title: t("account.allInboxes"),
          subtitle: t("account.allInboxesDescription"),
          category: "Mailboxes",
          icon: Inbox,
          keywords: ["unified", "all inboxes", "todas las bandejas", "bandeja unificada"],
          perform: () => {
            mailboxCtx.setAllMailboxes(true);
            go("/inbox");
          },
        });
      }
      for (const mb of mailboxCtx.mailboxes) {
        const address = `${mb.localPart}@${mb.hostname}`;
        const label = mb.displayName?.trim() || mb.localPart;
        builtins.push({
          id: `mailbox-${mb.id}`,
          title: label,
          subtitle: address,
          category: "Mailboxes",
          icon: Inbox,
          keywords: ["mailbox", "bandeja", address, mb.localPart],
          perform: () => {
            mailboxCtx.setSelectedMailbox(mb);
            go("/inbox");
          },
        });
      }
    }

    // Appearance & Settings shortcuts
    builtins.push(
      {
        id: "theme-light",
        title: t("palette.themeLight"),
        category: "Settings",
        icon: Sun,
        keywords: ["theme", "tema", "light", "claro"],
        perform: () => saveThemePreference("light"),
      },
      {
        id: "theme-dark",
        title: t("palette.themeDark"),
        category: "Settings",
        icon: Moon,
        keywords: ["theme", "tema", "dark", "oscuro"],
        perform: () => saveThemePreference("dark"),
      },
      {
        id: "theme-system",
        title: t("palette.themeSystem"),
        category: "Settings",
        icon: Settings,
        keywords: ["theme", "tema", "system", "sistema", "auto"],
        perform: () => saveThemePreference("system"),
      },
      ...ACCENT_OPTIONS.map((option) => ({
        id: `accent-${option.value}`,
        title: t("palette.accentColor", { color: t(option.labelKey) }),
        category: "Settings" as const,
        icon: Palette,
        keywords: ["accent", "acento", "color", option.value],
        perform: () => saveAccentColor(option.value),
      })),
      {
        id: "density-compact",
        title: t("palette.density", { mode: t("settings.density.compact") }),
        category: "Settings",
        icon: Settings,
        keywords: ["density", "densidad", "compact", "compacta"],
        perform: () => setListDensity("compact"),
      },
      {
        id: "density-default",
        title: t("palette.density", { mode: t("settings.density.default") }),
        category: "Settings",
        icon: Settings,
        keywords: ["density", "densidad", "default", "estandar"],
        perform: () => setListDensity("default"),
      },
      {
        id: "density-comfortable",
        title: t("palette.density", { mode: t("settings.density.comfortable") }),
        category: "Settings",
        icon: Settings,
        keywords: ["density", "densidad", "comfortable", "comoda"],
        perform: () => setListDensity("comfortable"),
      },
      {
        id: "reader-font-small",
        title: t("palette.readerFont", { size: t("settings.readerFont.small") }),
        category: "Settings",
        icon: FileType,
        keywords: ["font", "text", "tamano", "lectura", "small", "pequeno"],
        perform: () => setReaderFontSize("small"),
      },
      {
        id: "reader-font-normal",
        title: t("palette.readerFont", { size: t("settings.readerFont.normal") }),
        category: "Settings",
        icon: FileType,
        keywords: ["font", "text", "tamano", "lectura", "normal"],
        perform: () => setReaderFontSize("normal"),
      },
      {
        id: "reader-font-large",
        title: t("palette.readerFont", { size: t("settings.readerFont.large") }),
        category: "Settings",
        icon: FileType,
        keywords: ["font", "text", "tamano", "lectura", "large", "grande"],
        perform: () => setReaderFontSize("large"),
      },
      {
        id: "toggle-sender-avatars",
        title: t("palette.toggleSenderAvatars"),
        subtitle: showSenderAvatars ? t("settings.senderAvatars.on") : t("settings.senderAvatars.off"),
        category: "Settings",
        icon: UserRound,
        keywords: ["avatar", "avatars", "avatares", "remitente", "sender"],
        perform: () => setShowSenderAvatars(!showSenderAvatars),
      },
      {
        id: "settings-security",
        title: t("settings.nav.security"),
        subtitle: t("settingsPage.security.sessions"),
        category: "Settings",
        icon: ShieldCheck,
        keywords: ["security", "seguridad", "sessions", "sesiones", "passkey", "2fa"],
        perform: () => go("/settings/security"),
      },
      {
        id: "settings-inbox",
        title: t("settings.nav.inbox"),
        subtitle: t("settings.compose.undoTitle"),
        category: "Settings",
        icon: Settings,
        keywords: ["undo", "deshacer", "envio", "notifications", "sonido", "tracking", "inbox"],
        perform: () => go("/settings/inbox"),
      },
      {
        id: "settings-account",
        title: t("palette.accountTitle"),
        subtitle: t("palette.accountSubtitle"),
        category: "Settings",
        icon: Settings,
        keywords: ["settings", "configuracion", "account", "cuenta"],
        perform: () => go("/settings/account"),
      },
      {
        id: "show-help",
        title: t("palette.helpTitle"),
        subtitle: t("palette.helpSubtitle"),
        category: "General",
        icon: HelpCircle,
        shortcut: "?",
        keywords: ["help", "ayuda", "shortcuts", "atajos"],
        perform: () => setIsHelpModalOpen(true),
      },
    );

    return [...builtins, ...customCommands];
  }, [go, openComposer, visibleApps, mailboxCtx, setListDensity, setReaderFontSize, showSenderAvatars, setShowSenderAvatars, customCommands, t]);

  return (
    <ShortcutsContext.Provider
      value={{
        shortcutsEnabled,
        shortcutsPreferenceLoading,
        shortcutsPreferenceError,
        setShortcutsEnabled,
        openCommandPalette,
        closeCommandPalette,
        openHelpModal,
        closeHelpModal,
        registerShortcut,
        registerCommand,
        shortcuts: baseShortcuts,
        commands: allCommands,
      }}
    >
      {children}
      {shortcutsEnabled && !shortcutsPreferenceLoading && (
        <>
          <CommandPalette
            isOpen={isCommandPaletteOpen}
            onClose={closeCommandPalette}
            commands={allCommands}
          />
          <ShortcutsHelpDialog
            isOpen={isHelpModalOpen}
            onClose={closeHelpModal}
            shortcuts={baseShortcuts}
          />
        </>
      )}
    </ShortcutsContext.Provider>
  );
}
