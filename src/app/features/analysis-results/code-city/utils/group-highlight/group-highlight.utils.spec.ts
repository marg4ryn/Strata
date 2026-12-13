import { groupColorData } from './group-highlight.utils';
import type { GroupedFile } from './group-highlight.utils';

const FILES: GroupedFile[] = [
  { path: 'a.ts', group: 'TypeScript', color: 0x0000ff },
  { path: 'b.css', group: 'CSS', color: 0x00ff00 },
  { path: 'c.ts', group: 'TypeScript', color: 0x0000ff },
];

describe('groupColorData', () => {
  it('colors every file in the color of its group when no group is active', () => {
    expect(groupColorData(FILES, null)).toEqual([
      { path: 'a.ts', color: 0x0000ff, intensity: 1 },
      { path: 'b.css', color: 0x00ff00, intensity: 1 },
      { path: 'c.ts', color: 0x0000ff, intensity: 1 },
    ]);
  });

  it('colors only the files of the active group', () => {
    expect(groupColorData(FILES, 'TypeScript')).toEqual([
      { path: 'a.ts', color: 0x0000ff, intensity: 1 },
      { path: 'c.ts', color: 0x0000ff, intensity: 1 },
    ]);
  });

  it('colors nothing for an active group without files', () => {
    expect(groupColorData(FILES, 'Rust')).toEqual([]);
  });
});
