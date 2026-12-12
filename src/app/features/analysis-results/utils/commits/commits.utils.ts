import type { Commit } from '../../models/commits.model';

/** The commits made on one calendar day of the browser's time zone. */
export interface CommitDay {
  /** "YYYY-MM-DD" in the browser's time zone. */
  key: string;
  /** Local midnight of the day. */
  date: Date;
  /** Today or yesterday, as the user sees it; null for older days. */
  relative: 'today' | 'yesterday' | null;
  commits: Commit[];
}

export type ChangeBlock = 'added' | 'deleted' | 'empty';

/**
 * Groups commits by the day they were made on, keeping their order. A commit date is an instant,
 * so it is shown in the browser's time zone (ADR 0015), and so is the day it falls on.
 */
export function groupCommitsByDay(commits: readonly Commit[], now = new Date()): CommitDay[] {
  const days: CommitDay[] = [];
  const today = localMidnight(now);
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);

  for (const commit of commits) {
    const date = localMidnight(new Date(commit.date));
    const key = localDateKey(date);
    let day = days.at(-1);
    if (day?.key !== key) {
      day = { key, date, relative: relativeDay(date, today, yesterday), commits: [] };
      days.push(day);
    }
    day.commits.push(commit);
  }
  return days;
}

/** Splits a path into the folder, with its trailing slash, and the file name. */
export function splitPath(path: string): { folder: string; name: string } {
  const slash = path.lastIndexOf('/');
  return { folder: path.slice(0, slash + 1), name: path.slice(slash + 1) };
}

/**
 * Splits a few blocks between the added and the deleted lines in proportion, so the balance of
 * a change can be seen at a glance. A change of a single line still gets a block.
 */
export function changeBlocks(added: number, deleted: number, count = 5): ChangeBlock[] {
  const total = added + deleted;
  if (total === 0) return Array<ChangeBlock>(count).fill('empty');

  const filled = Math.min(count, total);
  let addedBlocks = Math.round((added / total) * filled);
  if (added > 0 && addedBlocks === 0) addedBlocks = 1;
  if (deleted > 0 && addedBlocks === filled) addedBlocks = filled - 1;
  const deletedBlocks = filled - addedBlocks;

  return [
    ...Array<ChangeBlock>(addedBlocks).fill('added'),
    ...Array<ChangeBlock>(deletedBlocks).fill('deleted'),
    ...Array<ChangeBlock>(count - filled).fill('empty'),
  ];
}

/** The name of the site a commit link leads to, or null when the site is not recognized. */
export function commitSiteName(url: string): 'GitHub' | 'GitLab' | null {
  let host: string;
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
  if (host === 'github.com' || host.endsWith('.github.com')) return 'GitHub';
  if (host.split('.').includes('gitlab')) return 'GitLab';
  return null;
}

function localMidnight(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function localDateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function relativeDay(date: Date, today: Date, yesterday: Date): CommitDay['relative'] {
  if (date.getTime() === today.getTime()) return 'today';
  if (date.getTime() === yesterday.getTime()) return 'yesterday';
  return null;
}
