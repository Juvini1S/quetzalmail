import type { CommandItem } from "./types";

function normalizeSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/**
 * Filter commands by matching title, subtitle, category, or keywords (diacritic-insensitive).
 */
export function filterCommands(commands: CommandItem[], query: string): CommandItem[] {
  const trimmed = query.trim();
  if (!trimmed) return commands;
  const lowerQuery = normalizeSearch(trimmed);

  return commands.filter((cmd) => {
    const matchTitle = normalizeSearch(cmd.title).includes(lowerQuery);
    const matchSubtitle = cmd.subtitle ? normalizeSearch(cmd.subtitle).includes(lowerQuery) : false;
    const matchCategory = normalizeSearch(cmd.category).includes(lowerQuery);
    const matchKeywords = cmd.keywords?.some((k) =>
      normalizeSearch(k).includes(lowerQuery)
    );
    return matchTitle || matchSubtitle || matchCategory || matchKeywords;
  });
}

/**
 * Group commands by their category string.
 */
export function groupCommandsByCategory(
  commands: CommandItem[]
): Record<string, CommandItem[]> {
  return commands.reduce((acc, item) => {
    if (!acc[item.category]) acc[item.category] = [];
    acc[item.category].push(item);
    return acc;
  }, {} as Record<string, CommandItem[]>);
}
