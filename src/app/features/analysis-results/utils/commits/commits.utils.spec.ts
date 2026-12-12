import type { Commit } from '../../models/commits.model';
import { changeBlocks, commitSiteName, groupCommitsByDay, splitPath } from './commits.utils';

function commit(hash: string, date: string): Commit {
  return {
    hash,
    shortHash: hash,
    date,
    author: 'Ada',
    message: hash,
    hasDescription: false,
    merge: false,
    filesChanged: 1,
    linesAdded: 1,
    linesDeleted: 0,
    url: null,
  };
}

/** An instant at a local time, written with the browser's own offset like the server would. */
function localInstant(year: number, month: number, day: number, hours: number): string {
  return new Date(year, month - 1, day, hours).toISOString();
}

describe('groupCommitsByDay', () => {
  const now = new Date(2026, 11, 12, 15);

  it('groups the commits by local day, keeping their order', () => {
    const commits = [
      commit('a', localInstant(2026, 12, 12, 9)),
      commit('b', localInstant(2026, 12, 12, 1)),
      commit('c', localInstant(2026, 12, 11, 23)),
      commit('d', localInstant(2026, 12, 3, 12)),
    ];

    const days = groupCommitsByDay(commits, now);

    expect(days.map((day) => [day.key, day.relative, day.commits.map((c) => c.hash)])).toEqual([
      ['2026-12-12', 'today', ['a', 'b']],
      ['2026-12-11', 'yesterday', ['c']],
      ['2026-12-03', null, ['d']],
    ]);
    expect(days[2].date).toEqual(new Date(2026, 11, 3));
  });

  it('puts a commit made late in the author’s evening on the day it was in the browser', () => {
    const instant = new Date(2026, 11, 10, 12);
    // The same instant, written in a zone 14 hours ahead of UTC.
    const shifted = new Date(instant.getTime() + 14 * 3_600_000).toISOString().slice(0, 19);
    const [day] = groupCommitsByDay([commit('a', `${shifted}+14:00`)], now);

    expect(day.key).toBe('2026-12-10');
  });

  it('returns no days for no commits', () => {
    expect(groupCommitsByDay([], now)).toEqual([]);
  });
});

describe('splitPath', () => {
  it.each([
    ['src/app/main.ts', 'src/app/', 'main.ts'],
    ['README.md', '', 'README.md'],
  ])('splits %s', (path, folder, name) => {
    expect(splitPath(path)).toEqual({ folder, name });
  });
});

describe('changeBlocks', () => {
  it.each([
    [0, 0, ['empty', 'empty', 'empty', 'empty', 'empty']],
    [1, 0, ['added', 'empty', 'empty', 'empty', 'empty']],
    [0, 3, ['deleted', 'deleted', 'deleted', 'empty', 'empty']],
    [60, 40, ['added', 'added', 'added', 'deleted', 'deleted']],
    [1000, 1, ['added', 'added', 'added', 'added', 'deleted']],
    [1, 1000, ['added', 'deleted', 'deleted', 'deleted', 'deleted']],
  ])('splits %i added and %i deleted lines', (added, deleted, blocks) => {
    expect(changeBlocks(added, deleted)).toEqual(blocks);
  });
});

describe('commitSiteName', () => {
  it.each([
    ['https://github.com/o/r/commit/abc', 'GitHub'],
    ['https://gitlab.com/o/r/-/commit/abc', 'GitLab'],
    ['https://gitlab.example.org/o/r/-/commit/abc', 'GitLab'],
    ['https://example.org/commit/abc', null],
    ['not a url', null],
  ])('recognizes %s', (url, name) => {
    expect(commitSiteName(url)).toBe(name);
  });
});
