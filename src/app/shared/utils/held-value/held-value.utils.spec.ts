import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { heldValue } from './held-value.utils';

const MIN_DISPLAY = 800;

describe('heldValue', () => {
  const source = signal('a');

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    source.set('a');
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function create() {
    const held = TestBed.runInInjectionContext(() => heldValue(source, () => MIN_DISPLAY));
    TestBed.tick();
    return held;
  }

  /** Changes the source and lets the effect react. */
  function change(value: string): void {
    source.set(value);
    TestBed.tick();
  }

  function after(ms: number): void {
    vi.advanceTimersByTime(ms);
    TestBed.tick();
  }

  it('shows the first value at once', () => {
    expect(create()()).toBe('a');
  });

  it('takes the first value when its effect first runs, as for a component input', () => {
    const held = TestBed.runInInjectionContext(() => heldValue(source, () => MIN_DISPLAY));
    source.set('b');
    TestBed.tick();

    expect(held()).toBe('b');
  });

  it('keeps a value for its minimum display time before showing the next one', () => {
    const held = create();

    change('b');
    after(MIN_DISPLAY - 1);
    expect(held()).toBe('a');

    after(1);
    expect(held()).toBe('b');
  });

  it('shows a change at once when the value was shown long enough', () => {
    const held = create();
    after(MIN_DISPLAY);

    change('b');

    expect(held()).toBe('b');
  });

  it('shows only the latest of several quick changes, at the time it was due', () => {
    const held = create();

    change('b');
    after(300);
    change('c');
    after(MIN_DISPLAY - 300 - 1);
    expect(held()).toBe('a');

    after(1);
    expect(held()).toBe('c');
  });

  it('keeps following a source that never stops changing', () => {
    const held = create();
    const shown: string[] = [];

    for (let i = 1; i <= 20; i++) {
      change(`v${i}`);
      after(100);
      if (shown.at(-1) !== held()) shown.push(held());
    }

    expect(shown).toEqual(['a', 'v8', 'v16']);
  });

  it('holds the new value for its minimum display time too', () => {
    const held = create();
    after(MIN_DISPLAY);
    change('b');

    change('c');
    after(MIN_DISPLAY - 1);
    expect(held()).toBe('b');

    after(1);
    expect(held()).toBe('c');
  });

  it('cancels a pending change when the source returns to the shown value', () => {
    const held = create();

    change('b');
    change('a');
    after(MIN_DISPLAY);

    expect(held()).toBe('a');
  });
});
