import { dateToCalendarKey, localNowAsUtcMidnight } from './date.utils';

describe('dateToCalendarKey', () => {
  it.each([
    ['2026-07-18T00:00:00Z', 20260718],
    ['2026-01-01T00:00:00Z', 20260101],
    ['2026-12-31T00:00:00Z', 20261231],
  ])('encodes %s as %i (YYYYMMDD)', (iso, expected) => {
    expect(dateToCalendarKey(new Date(iso))).toBe(expected);
  });

  it('uses the UTC calendar day and ignores the time of day', () => {
    const midnight = new Date(Date.UTC(2026, 6, 18, 0, 0, 0));
    const lastSecond = new Date(Date.UTC(2026, 6, 18, 23, 59, 59));

    expect(dateToCalendarKey(lastSecond)).toBe(dateToCalendarKey(midnight));
  });

  it.each([
    ['consecutive days', Date.UTC(2026, 6, 17), Date.UTC(2026, 6, 18)],
    ['a month boundary', Date.UTC(2026, 0, 31), Date.UTC(2026, 1, 1)],
    ['a year boundary', Date.UTC(2025, 11, 31), Date.UTC(2026, 0, 1)],
  ])('orders keys chronologically across %s', (_, earlier, later) => {
    expect(dateToCalendarKey(new Date(earlier))).toBeLessThan(dateToCalendarKey(new Date(later)));
  });

  it('returns NaN for an invalid date', () => {
    expect(dateToCalendarKey(new Date('not-a-date'))).toBeNaN();
  });
});

describe('localNowAsUtcMidnight', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns UTC midnight of the current local calendar day', () => {
    vi.setSystemTime(new Date(2026, 6, 18, 15, 30, 45));

    expect(localNowAsUtcMidnight().toISOString()).toBe('2026-07-18T00:00:00.000Z');
  });

  it.each([
    ['just after local midnight', new Date(2026, 0, 1, 0, 5)],
    ['just before local midnight', new Date(2026, 0, 1, 23, 55)],
  ])('keeps the local calendar day %s', (_, localNow) => {
    vi.setSystemTime(localNow);

    expect(dateToCalendarKey(localNowAsUtcMidnight())).toBe(20260101);
  });
});
