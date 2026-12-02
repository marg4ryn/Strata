import { effect, signal, untracked } from '@angular/core';
import type { Signal } from '@angular/core';

/** Whether to show a loader, and a way to show it at once. */
export type DelayedLoading = Signal<boolean> & {
  /**
   * Shows the loader without waiting for the delay, e.g. right after the user asked to try
   * again. It still stays for its minimum display time.
   */
  showNow(): void;
};

/**
 * Whether to show a loader for something that is loading. The loader appears only once loading
 * takes longer than `delay`, so it does not flash for fast loads, and then stays for at least
 * `minDisplay`, so it does not blink. All times are in milliseconds.
 *
 * Must be called in an injection context.
 */
export function delayedLoading(
  isLoading: () => boolean,
  delay: () => number,
  minDisplay: () => number,
): DelayedLoading {
  const shown = signal(false);
  let shownAt: number | null = null;

  const show = (): void => {
    shown.set(true);
    shownAt = Date.now();
  };

  effect((onCleanup) => {
    if (isLoading()) {
      if (!untracked(shown)) {
        const id = setTimeout(show, delay());
        onCleanup(() => clearTimeout(id));
      }
    } else if (shown() && shownAt !== null) {
      const remaining = Math.max(minDisplay() - (Date.now() - shownAt), 0);
      const id = setTimeout(() => {
        shown.set(false);
        shownAt = null;
      }, remaining);
      onCleanup(() => clearTimeout(id));
    } else {
      shown.set(false);
    }
  });

  return Object.assign(shown.asReadonly(), { showNow: show });
}
