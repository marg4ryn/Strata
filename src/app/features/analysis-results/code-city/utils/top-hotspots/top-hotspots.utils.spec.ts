import type { Hotspot } from '../../../models/hotspots.model';
import { topHotspots } from './top-hotspots.utils';

function hotspots(count: number): Hotspot[] {
  return Array.from({ length: count }, (_, i) => ({ path: `f${i}.ts`, normalizedValue: i }));
}

function paths(items: Hotspot[]): string[] {
  return items.map((item) => item.path);
}

describe('topHotspots', () => {
  it('keeps the 15% of files most likely to be a hotspot, most likely first', () => {
    expect(paths(topHotspots(hotspots(20), 'en'))).toEqual(['f19.ts', 'f18.ts', 'f17.ts']);
  });

  it('keeps at least one file and at most 30', () => {
    expect(topHotspots(hotspots(2), 'en')).toHaveLength(1);
    expect(topHotspots(hotspots(1000), 'en')).toHaveLength(30);
    expect(topHotspots([], 'en')).toEqual([]);
  });

  it('orders files as likely as each other by path', () => {
    const items = [
      { path: 'b.ts', normalizedValue: 1 },
      { path: 'a.ts', normalizedValue: 1 },
    ];

    expect(paths(topHotspots([...items, ...hotspots(10)], 'en'))).toEqual(['f9.ts', 'f8.ts']);
    expect(paths(topHotspots(items, 'en'))).toEqual(['a.ts']);
  });

  it('does not change the given list', () => {
    const items = hotspots(3);

    topHotspots(items, 'en');

    expect(paths(items)).toEqual(['f0.ts', 'f1.ts', 'f2.ts']);
  });
});
