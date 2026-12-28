"use client";

import React, { useId, useRef } from "react";
import { X, Keyboard } from "@/components/icons";
import { useLanguage } from "@/components/language-provider";
import type { TranslationKey } from "@/lib/i18n/types";
import type { ShortcutDefinition } from "./types";
import { useDialogFocus } from "@/components/use-dialog-focus";

interface ShortcutsHelpDialogProps {
  isOpen: boolean;
  onClose: () => void;
  shortcuts: ShortcutDefinition[];
}

// Puts a styled key badge where the translation has its {key} placeholder.
function withKey(text: string, key: string) {
  const [before, after = ""] = text.split("{key}");
  return (
    <>
      {before}
      <kbd className="rounded bg-surface-strong px-1.5 py-0.5 font-mono text-fg-body">{key}</kbd>
      {after}
    </>
  );
}

export function ShortcutsHelpDialog({ isOpen, onClose, shortcuts }: ShortcutsHelpDialogProps) {
  if (!isOpen) return null;
  return <ShortcutsHelpDialogContent onClose={onClose} shortcuts={shortcuts} />;
}

function ShortcutsHelpDialogContent({
  onClose,
  shortcuts,
}: Omit<ShortcutsHelpDialogProps, "isOpen">) {
  const { t } = useLanguage();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  useDialogFocus(dialogRef, closeRef);

  const grouped = shortcuts.reduce((acc, item) => {
    if (!acc[item.category]) acc[item.category] = [];
    acc[item.category].push(item);
    return acc;
  }, {} as Record<string, ShortcutDefinition[]>);

  const formatKey = (shortcut: ShortcutDefinition) => {
    const parts: string[] = [];
    if (shortcut.modifiers) {
      if (shortcut.modifiers.includes("ctrl") || shortcut.modifiers.includes("meta")) {
        parts.push(t("shortcutsHelp.ctrl"));
      }
      if (shortcut.modifiers.includes("alt")) parts.push("Alt");
      if (shortcut.modifiers.includes("shift")) parts.push("Shift");
    }
    parts.push(shortcut.key.toUpperCase());
    return parts.join(" + ");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px] dark:bg-black/60 animate-in fade-in duration-100">
      <div
        className="fixed inset-0"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={(event) => {
          if (event.key !== "Escape" && event.key !== "?") return;
          event.stopPropagation();
          onClose();
        }}
        className="relative z-10 flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line-subtle px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="rounded-lg bg-accent-surface p-1.5 text-accent-strong">
              <Keyboard className="h-5 w-5" />
            </div>
            <div>
              <h2 id={titleId} className="text-base font-semibold text-fg">
                {t("shortcutsHelp.title")}
              </h2>
              <p className="text-xs text-fg-muted">
                {t("shortcutsHelp.subtitle")}
              </p>
            </div>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={t("shortcutsHelp.close")}
            className="rounded-lg p-1.5 text-fg-subtle transition-colors hover:bg-surface-muted hover:text-fg"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Categories */}
        <div className="grid grid-cols-1 gap-6 overflow-y-auto p-6 md:grid-cols-2">
          {Object.entries(grouped).map(([category, items]) => (
            <div key={category} className="space-y-3">
              <h3 className="border-b border-line-subtle pb-1.5 text-xs font-semibold uppercase tracking-wider text-fg-muted">
                {t(`shortcut.category.${category}` as TranslationKey)}
              </h3>
              <div className="space-y-2">
                {items.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 text-sm"
                  >
                    <span className="text-fg-body">
                      {item.label}
                    </span>
                    <kbd className="shrink-0 rounded-md border border-line bg-surface-muted px-2 py-0.5 font-mono text-xs font-medium text-fg-secondary shadow-2xs">
                      {formatKey(item)}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-line-subtle bg-surface-subtle px-6 py-3 text-xs text-fg-muted">
          <span>{withKey(t("shortcutsHelp.pressToToggle", { key: "{key}" }), "?")}</span>
          <span>{withKey(t("shortcutsHelp.pressToClose", { key: "{key}" }), "ESC")}</span>
        </div>
      </div>
    </div>
  );
}
