/** A rectangle of a fractal figure, in percent of the figure's width and height. */
export interface FractalRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Lays out a fractal figure (D'Ambros, Lanza, Gall, 2005): each share, from the first, takes
 * its part of the space the previous ones left, cut alternately across the width and the
 * height, so every rectangle's area is proportional to its share. The shares do not need to
 * add up to 100; zero and negative shares get an empty rectangle.
 */
export function fractalLayout(shares: readonly number[]): FractalRect[] {
  let remaining = shares.reduce((sum, share) => sum + Math.max(share, 0), 0);
  let space: FractalRect = { x: 0, y: 0, width: 100, height: 100 };

  return shares.map((share, i) => {
    const part = remaining > 0 ? Math.max(share, 0) / remaining : 0;
    remaining -= Math.max(share, 0);

    if (i % 2 === 0) {
      const width = space.width * part;
      const rect = { ...space, width };
      space = { ...space, x: space.x + width, width: space.width - width };
      return rect;
    }

    const height = space.height * part;
    const rect = { ...space, height };
    space = { ...space, y: space.y + height, height: space.height - height };
    return rect;
  });
}
