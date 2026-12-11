import { fractalLayout } from './fractal-layout.utils';

function area(rect: { width: number; height: number }): number {
  return (rect.width * rect.height) / 100;
}

describe('fractalLayout', () => {
  it('gives a single share the whole figure', () => {
    expect(fractalLayout([42])).toEqual([{ x: 0, y: 0, width: 100, height: 100 }]);
  });

  it('cuts across the width, then the height, in turn', () => {
    expect(fractalLayout([50, 25, 25])).toEqual([
      { x: 0, y: 0, width: 50, height: 100 },
      { x: 50, y: 0, width: 50, height: 50 },
      { x: 50, y: 50, width: 50, height: 50 },
    ]);
  });

  it('makes every area proportional to its share, whatever the shares add up to', () => {
    const rects = fractalLayout([6, 3, 2, 1]);

    expect(rects.map(area)).toEqual([50, 25, expect.closeTo(16.67, 2), expect.closeTo(8.33, 2)]);
  });

  it('fills the figure without overlaps', () => {
    const rects = fractalLayout([40, 30, 20, 10]);

    expect(rects.reduce((sum, rect) => sum + area(rect), 0)).toBeCloseTo(100);
    expect(rects[3]).toEqual({ x: 80, y: 50, width: 20, height: 50 });
  });

  it('gives no room to empty or negative shares', () => {
    const rects = fractalLayout([80, 0, -5, 20]);

    expect(rects.map(area)).toEqual([80, 0, 0, 20]);
  });

  it('lays out nothing, or nothing visible, without shares', () => {
    expect(fractalLayout([])).toEqual([]);
    expect(fractalLayout([0, 0]).map(area)).toEqual([0, 0]);
  });
});
