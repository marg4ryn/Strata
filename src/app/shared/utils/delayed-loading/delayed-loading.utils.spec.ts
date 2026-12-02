import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { delayedLoading } from './delayed-loading.utils';

const DELAY = 200;
const MIN_DISPLAY = 300;

describe('delayedLoading', () => {
  const loading = signal(false);

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    loading.set(false);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function create() {
    const shown = TestBed.runInInjectionContext(() =>
      delayedLoading(
        loading,
        () => DELAY,
        () => MIN_DISPLAY,
      ),
    );
    TestBed.tick();
    return shown;
  }

  /** Sets whether something is loading and lets the effect react. */
  function setLoading(value: boolean): void {
    loading.set(value);
    TestBed.tick();
  }

  function after(ms: number): void {
    vi.advanceTimersByTime(ms);
    TestBed.tick();
  }

  it('shows nothing while nothing is loading', () => {
    const shown = create();

    after(1000);

    expect(shown()).toBe(false);
  });

  it('shows the loader once loading takes longer than the delay', () => {
    const shown = create();

    setLoading(true);
    after(DELAY - 1);
    expect(shown()).toBe(false);

    after(1);
    expect(shown()).toBe(true);
  });

  it('never shows the loader for a load faster than the delay', () => {
    const shown = create();

    setLoading(true);
    after(DELAY - 1);
    setLoading(false);

    // Not even briefly, once the delay would have passed.
    for (let elapsed = 0; elapsed < DELAY + MIN_DISPLAY; elapsed += 10) {
      after(10);
      expect(shown()).toBe(false);
    }
  });

  it('keeps the loader for its minimum display time after loading ends', () => {
    const shown = create();
    setLoading(true);
    after(DELAY + 100);

    setLoading(false);
    after(MIN_DISPLAY - 100 - 1);
    expect(shown()).toBe(true);

    after(1);
    expect(shown()).toBe(false);
  });

  it('hides the loader at once when it was shown for its minimum display time', () => {
    const shown = create();
    setLoading(true);
    after(DELAY + MIN_DISPLAY);

    setLoading(false);
    after(0);

    expect(shown()).toBe(false);
  });

  it('keeps the loader without a new delay when loading starts again while it is shown', () => {
    const shown = create();
    setLoading(true);
    after(DELAY);
    setLoading(false);

    setLoading(true);
    after(MIN_DISPLAY);
    expect(shown()).toBe(true);

    setLoading(false);
    after(0);
    expect(shown()).toBe(false);
  });

  describe('shown at once', () => {
    it('shows the loader without the delay', () => {
      const shown = create();

      shown.showNow();
      setLoading(true);

      expect(shown()).toBe(true);
    });

    it('keeps it for its minimum display time, even if loading never starts', () => {
      const shown = create();

      shown.showNow();
      TestBed.tick();
      after(MIN_DISPLAY - 1);
      expect(shown()).toBe(true);

      after(1);
      expect(shown()).toBe(false);
    });

    it('keeps it while loading takes longer than its minimum display time', () => {
      const shown = create();
      shown.showNow();
      setLoading(true);

      after(MIN_DISPLAY * 2);
      expect(shown()).toBe(true);

      setLoading(false);
      after(0);
      expect(shown()).toBe(false);
    });
  });
});
