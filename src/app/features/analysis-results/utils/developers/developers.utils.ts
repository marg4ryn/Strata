import type { AuthorStatistics } from '../../models/author-statistics.model';

export type DeveloperSort = 'commits' | 'linesChanged' | 'leadFiles' | 'lastCommit' | 'name';
export type DeveloperStatus = 'all' | 'active' | 'inactive';

/** Keeps the developers whose name or e-mail contains the query, case ignored, and the status. */
export function filterDevelopers(
  developers: readonly AuthorStatistics[],
  query: string,
  status: DeveloperStatus,
): AuthorStatistics[] {
  const needle = query.trim().toLowerCase();
  return developers.filter(
    (developer) =>
      (status === 'all' || developer.isActive === (status === 'active')) &&
      (!needle ||
        developer.name.toLowerCase().includes(needle) ||
        developer.emails.some((email) => email.toLowerCase().includes(needle))),
  );
}

/** Sorts a copy: numbers and the last commit from the highest or newest, names alphabetically. */
export function sortDevelopers(
  developers: readonly AuthorStatistics[],
  sort: DeveloperSort,
): AuthorStatistics[] {
  const byName = (a: AuthorStatistics, b: AuthorStatistics) => a.name.localeCompare(b.name);
  const descending =
    (value: (developer: AuthorStatistics) => number) =>
    (a: AuthorStatistics, b: AuthorStatistics) =>
      value(b) - value(a) || byName(a, b);

  const compare = {
    commits: descending((developer) => developer.commits),
    linesChanged: descending((developer) => developer.linesAdded + developer.linesDeleted),
    leadFiles: descending((developer) => developer.filesAsLeadAuthor),
    // "YYYY-MM-DD" sorts like the date it stands for.
    lastCommit: (a: AuthorStatistics, b: AuthorStatistics) =>
      b.lastCommitDate.localeCompare(a.lastCommitDate) || byName(a, b),
    name: byName,
  }[sort];

  return [...developers].sort(compare);
}

/** A share of all commits, in percent; 0 when there are no commits. */
export function commitShare(commits: number, totalCommits: number): number {
  return totalCommits > 0 ? (commits / totalCommits) * 100 : 0;
}
