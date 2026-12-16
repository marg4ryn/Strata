export type CodeAgeCategory = 'young' | 'mid' | 'old';

const YOUNG_MAX_DAYS = 90;
const MID_MAX_DAYS = 365;

export const CODE_AGE_CATEGORIES: readonly CodeAgeCategory[] = ['young', 'mid', 'old'];

export const CODE_AGE_COLORS: Record<CodeAgeCategory, number> = {
  young: 0x1e90ff,
  mid: 0xbf1b1b,
  old: 0xffffff,
};

/** Young code changed in the last 90 days, maturing code in the last year, stable code before. */
export function codeAgeCategory(days: number): CodeAgeCategory {
  if (days <= YOUNG_MAX_DAYS) return 'young';
  if (days <= MID_MAX_DAYS) return 'mid';
  return 'old';
}
