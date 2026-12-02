import { effect, untracked } from '@angular/core';
import type { WritableSignal } from '@angular/core';

export interface ListHover {
  /** The pointer entered, or the focus moved to, the item of this path. */
  enter(path: string): void;
  /** The pointer or the focus left the item of this path. */
  leave(path: string): void;
}

/**
 * The hover a list reports for its items. It ends the hover only if it is still the one the list
 * set, not one set since by the city. An item removed from the list gets no mouseleave or blur,
 * so its hover also ends once the item is no longer shown.
 *
 * Must be called in an injection context.
 */
export function listHover(
  hoveredNodePath: WritableSignal<string | null>,
  shownPaths: () => readonly string[],
): ListHover {
  let hovered: string | null = null;

  const leave = (path: string): void => {
    if (hovered !== path) return;
    hovered = null;
    if (untracked(hoveredNodePath) === path) hoveredNodePath.set(null);
  };

  effect(() => {
    const shown = shownPaths();
    if (hovered !== null && !shown.includes(hovered)) {
      leave(hovered);
    }
  });

  return {
    enter(path) {
      hovered = path;
      hoveredNodePath.set(path);
    },
    leave,
  };
}
