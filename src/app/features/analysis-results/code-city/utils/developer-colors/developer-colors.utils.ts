import type { LeadAuthorsDetails } from '../../../models/lead-authors.model';

export const DEVELOPER_COLORS: readonly number[] = [
  0x00a8ff, // Light blue
  0x4cd137, // Grass green
  0xfbc531, // Sunny yellow
  0xff4757, // Raspberry red
  0x9c88ff, // Light purple
  0x00d8d6, // Turquoise / Cyan
  0xe84393, // Magenta / Pink
  0xffa502, // Light orange
];

export const FALLBACK_DEVELOPER_COLOR = 0x808080;

/** Stands for the files that have no lead author. */
export const NO_AUTHOR = '-';

/** How many files each developer leads. */
export function countLeadAuthors(items: readonly LeadAuthorsDetails[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const item of items) {
    const author = item.leadAuthor ?? NO_AUTHOR;
    counts.set(author, (counts.get(author) ?? 0) + 1);
  }
  return counts;
}

/**
 * The color of each lead author in the Code City: the developers who lead the most files come
 * first in the palette, which repeats when there are more developers than colors.
 */
export function developerColors(
  leadCounts: ReadonlyMap<string, number>,
  lang: string,
): Map<string, number> {
  return new Map(
    Array.from(leadCounts)
      .sort(([nameA, a], [nameB, b]) => b - a || nameA.localeCompare(nameB, lang))
      .map(([name], i) => [name, DEVELOPER_COLORS[i % DEVELOPER_COLORS.length]] as const),
  );
}
