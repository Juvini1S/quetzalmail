"use client";

import React from "react";
import type { CommandItem } from "./types";

interface CommandPaletteItemProps {
  id: string;
  item: CommandItem;
  isActive: boolean;
  onSelect: () => void;
  onHover: () => void;
}

export function CommandPaletteItem({
  id,
  item,
  isActive,
  onSelect,
  onHover,
}: CommandPaletteItemProps) {
  const Icon = item.icon;

  return (
    <button
      id={id}
      type="button"
      role="option"
      aria-selected={isActive}
      tabIndex={-1}
      onClick={onSelect}
      onMouseEnter={onHover}
      className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition-colors ${
        isActive
          ? "bg-primary text-on-fill"
          : "text-fg hover:bg-surface-muted"
      }`}
    >
      <div className="flex min-w-0 items-center gap-3">
        {Icon && (
          <Icon
            className={`h-4 w-4 shrink-0 ${
              isActive
                ? "text-on-fill"
                : "text-fg-muted"
            }`}
          />
        )}
        <div className="truncate">
          <span className="text-sm font-medium">{item.title}</span>
          {item.subtitle && (
            <span
              className={`ml-2 truncate text-xs ${
                isActive
                  ? "text-on-fill/85"
                  : "text-fg-muted"
              }`}
            >
              {item.subtitle}
            </span>
          )}
        </div>
      </div>
      {item.shortcut && (
        <kbd
          className={`shrink-0 rounded-md px-2 py-0.5 font-mono text-xs font-medium ${
            isActive
              ? "bg-primary-hover text-on-fill"
              : "border border-line bg-surface-muted text-fg-muted"
          }`}
        >
          {item.shortcut}
        </kbd>
      )}
    </button>
  );
}
