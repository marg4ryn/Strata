import type { Hotspot } from '../../../models/hotspots.model';

/** The color of hotspots in the Code City. */
export const HOTSPOT_COLOR = 0xbf1b1b;

const MAX_HOTSPOTS = 30;
const SHARE_OF_HOTSPOTS = 0.15;

/**
 * The files the Code City shows as hotspots: the 15% of files most likely to be one, at least
 * one and at most 30, most likely first.
 */
export function topHotspots(all: readonly Hotspot[], lang: string): Hotspot[] {
  if (all.length === 0) return [];

  const count = Math.min(Math.max(Math.ceil(all.length * SHARE_OF_HOTSPOTS), 1), MAX_HOTSPOTS);

  return [...all]
    .sort((a, b) => b.normalizedValue - a.normalizedValue || a.path.localeCompare(b.path, lang))
    .slice(0, count);
}
