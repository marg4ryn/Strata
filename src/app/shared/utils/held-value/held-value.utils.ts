import { effect, signal, untracked } from '@angular/core';
import type { Signal } from '@angular/core';

/**
 * A value that follows its source, but keeps each value it shows for at least `minDisplay`
 * milliseconds, so it can be read. A change after that time shows at once; a change before it
 * waits until the time is up, and then the latest value is shown, skipping any in between.
 *
 * Unlike a debounce, it never lags behind a source that changes rarely, and never stops
 * following one that changes often.
 *
 * Must be called in an injection context. The first value is taken when the effect first runs,
 * not when this is called, so a component input already has its value; its time starts then.
 */
export function heldValue<T>(source: () => T, minDisplay: () => number): Signal<T> {
  const shown = signal(untracked(source));
  let shownAt: number | null = null;

  effect((onCleanup) => {
    const next = source();

    const show = (): void => {
      shown.set(next);
      shownAt = Date.now();
    };

    if (shownAt === null) {
      show();
      return;
    }
    // A pending change is cancelled when the source returns to the shown value.
    if (Object.is(next, untracked(shown))) return;

    const remaining = minDisplay() - (Date.now() - shownAt);
    if (remaining <= 0) {
      show();
    } else {
      const id = setTimeout(show, remaining);
      onCleanup(() => clearTimeout(id));
    }
  });

  return shown.asReadonly();
}
