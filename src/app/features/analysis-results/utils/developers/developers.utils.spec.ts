import type { AuthorStatistics } from '../../models/author-statistics.model';
import { commitShare, filterDevelopers, sortDevelopers } from './developers.utils';

function developer(name: string, overrides: Partial<AuthorStatistics> = {}): AuthorStatistics {
  return {
    name,
    emails: [`${name.toLowerCase()}@example.com`],
    firstCommitDate: '2024-01-01',
    lastCommitDate: '2024-03-01',
    isActive: true,
    daysSinceLastCommit: 30,
    commits: 10,
    linesAdded: 100,
    linesDeleted: 10,
    existingFilesModified: 5,
    filesAsLeadAuthor: 2,
    ...overrides,
  };
}

const ADA = developer('Ada', { commits: 30, linesAdded: 50, linesDeleted: 0 });
const GRACE = developer('Grace', {
  isActive: false,
  emails: ['g.hopper@navy.mil'],
  lastCommitDate: '2023-06-01',
  filesAsLeadAuthor: 9,
});
const LINUS = developer('Linus', { commits: 30, linesAdded: 900, lastCommitDate: '2024-03-20' });
const DEVELOPERS = [GRACE, LINUS, ADA];

const names = (developers: AuthorStatistics[]) => developers.map((item) => item.name);

describe('filterDevelopers', () => {
  it.each([
    ['', 'all', ['Grace', 'Linus', 'Ada']],
    ['', 'active', ['Linus', 'Ada']],
    ['', 'inactive', ['Grace']],
    ['  NUS ', 'all', ['Linus']],
    ['navy', 'all', ['Grace']],
    ['navy', 'active', []],
  ] as const)('keeps the developers matching %j and the status %s', (query, status, expected) => {
    expect(names(filterDevelopers(DEVELOPERS, query, status))).toEqual(expected);
  });
});

describe('sortDevelopers', () => {
  it.each([
    ['commits', ['Ada', 'Linus', 'Grace']],
    ['linesChanged', ['Linus', 'Grace', 'Ada']],
    ['leadFiles', ['Grace', 'Ada', 'Linus']],
    ['lastCommit', ['Linus', 'Ada', 'Grace']],
    ['name', ['Ada', 'Grace', 'Linus']],
  ] as const)('sorts by %s, ties by name', (sort, expected) => {
    expect(names(sortDevelopers(DEVELOPERS, sort))).toEqual(expected);
  });

  it('sorts the developers with the same last commit by name', () => {
    const developers = [GRACE, developer('Zoe'), developer('Bob'), ADA];

    expect(names(sortDevelopers(developers, 'lastCommit'))).toEqual(['Ada', 'Bob', 'Zoe', 'Grace']);
  });

  it('leaves the given list as it was', () => {
    const developers = [...DEVELOPERS];
    sortDevelopers(developers, 'name');

    expect(developers).toEqual(DEVELOPERS);
  });
});

describe('commitShare', () => {
  it('is the percentage of all commits', () => {
    expect(commitShare(ADA.commits, 120)).toBe(25);
  });

  it('is 0 when there are no commits', () => {
    expect(commitShare(ADA.commits, 0)).toBe(0);
  });
});
