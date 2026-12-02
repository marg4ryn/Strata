import { aggregatePoints, formatBucketLabel } from './aggregation.utils';
import type { ChartAggregationMode, ChartAggregationPeriod } from './aggregation.utils';

/** Aggregates `[date, value]` pairs and returns the buckets as `{ key: value }`. */
function buckets(
  points: [string, number][],
  period: ChartAggregationPeriod,
  mode?: ChartAggregationMode,
): Record<string, number> {
  const result = aggregatePoints(
    points.map(([date, value]) => ({ date, value })),
    period,
    mode,
  );
  return Object.fromEntries(result);
}

/**
 * Bucket keys and labels are calendar dates, so they must not depend on the browser's time
 * zone (see ADR 0015). These zones are far west and far east of UTC.
 */
const TIME_ZONES = ['America/Los_Angeles', 'Pacific/Kiritimati'];

describe('aggregatePoints', () => {
  it('keeps one bucket per day', () => {
    expect(
      buckets(
        [
          ['2024-01-01', 5],
          ['2024-01-03', 3],
        ],
        'day',
      ),
    ).toEqual({ '2024-01-01': 5, '2024-01-03': 3 });
  });

  describe('by week', () => {
    it.each([
      { day: 'Monday', date: '2024-01-01' },
      { day: 'Wednesday', date: '2024-01-03' },
      { day: 'Sunday', date: '2024-01-07' },
    ])('puts $day into the week starting on Monday', ({ date }) => {
      expect(buckets([[date, 1]], 'week')).toEqual({ '2024-01-01': 1 });
    });

    it('starts a new week on Monday', () => {
      expect(
        buckets(
          [
            ['2024-01-07', 1],
            ['2024-01-08', 2],
          ],
          'week',
        ),
      ).toEqual({ '2024-01-01': 1, '2024-01-08': 2 });
    });

    it('keys a week that starts in the previous year by its Monday', () => {
      expect(buckets([['2024-01-01', 1]], 'week')).toEqual({ '2024-01-01': 1 });
      expect(buckets([['2023-12-31', 1]], 'week')).toEqual({ '2023-12-25': 1 });
    });
  });

  describe('by two weeks', () => {
    it('starts counting from the Monday of the earliest point, whatever the input order', () => {
      expect(
        buckets(
          [
            ['2024-01-10', 5],
            ['2024-01-03', 2],
          ],
          'biweek',
        ),
      ).toEqual({ '2024-01-01': 7 });
    });

    it('starts a new bucket every 14 days', () => {
      expect(
        buckets(
          [
            ['2024-01-01', 1],
            ['2024-01-14', 2],
            ['2024-01-15', 3],
            ['2024-01-30', 4],
          ],
          'biweek',
        ),
      ).toEqual({ '2024-01-01': 3, '2024-01-15': 3, '2024-01-29': 4 });
    });
  });

  describe('by month', () => {
    it('keys each month by year and month', () => {
      expect(
        buckets(
          [
            ['2023-12-31', 1],
            ['2024-01-01', 2],
            ['2024-01-31', 3],
          ],
          'month',
        ),
      ).toEqual({ '2023-12': 1, '2024-01': 5 });
    });
  });

  describe('modes', () => {
    const sameDay: [string, number][] = [
      ['2024-01-01', 5],
      ['2024-01-01', -1.5],
      ['2024-01-01', 9],
    ];

    it('sums the values of a bucket by default', () => {
      expect(buckets(sameDay, 'day')).toEqual({ '2024-01-01': 12.5 });
    });

    it('keeps the largest value of a bucket', () => {
      expect(buckets(sameDay, 'day', 'max')).toEqual({ '2024-01-01': 9 });
    });

    it('keeps the largest value of a bucket with only negative values', () => {
      expect(
        buckets(
          [
            ['2024-01-01', -5],
            ['2024-01-02', -3],
          ],
          'week',
          'max',
        ),
      ).toEqual({ '2024-01-01': -3 });
    });
  });

  it.each<ChartAggregationPeriod>(['day', 'week', 'biweek', 'month'])(
    'returns no buckets for no points (by %s)',
    (period) => {
      expect(buckets([], period)).toEqual({});
    },
  );
});

describe('formatBucketLabel', () => {
  it.each([
    { period: 'month' as const, key: '2024-03', lang: 'en', label: 'March 2024' },
    { period: 'month' as const, key: '2024-03', lang: 'pl', label: 'marzec 2024' },
    { period: 'week' as const, key: '2024-03-15', lang: 'en', label: 'March 15' },
    { period: 'week' as const, key: '2024-03-15', lang: 'pl', label: '15 marca' },
  ])('labels a $period in $lang as "$label"', ({ period, key, lang, label }) => {
    expect(formatBucketLabel(key, period, lang)).toBe(label);
  });
});

describe.each(TIME_ZONES)('in the %s time zone', (timeZone) => {
  beforeEach(() => {
    vi.stubEnv('TZ', timeZone);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('is really in that time zone', () => {
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(timeZone);
  });

  it('keeps the same week and two-week buckets', () => {
    expect(buckets([['2024-01-07', 1]], 'week')).toEqual({ '2024-01-01': 1 });
    expect(
      buckets(
        [
          ['2024-01-03', 1],
          ['2024-01-15', 2],
        ],
        'biweek',
      ),
    ).toEqual({ '2024-01-01': 1, '2024-01-15': 2 });
  });

  it('labels the first day of a month and a month as they are', () => {
    expect(formatBucketLabel('2024-03-01', 'day', 'en')).toBe('March 01');
    expect(formatBucketLabel('2024-03', 'month', 'en')).toBe('March 2024');
  });
});
