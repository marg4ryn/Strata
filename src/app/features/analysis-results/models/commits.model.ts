import type { ISODateString, ISOOffsetDateTime } from '@app/shared/utils';

/** One row of the commit list: GET /analysis/{id}/commits. */
export interface Commit {
  hash: string;
  shortHash: string;
  /** Author date, in the author's timezone. */
  date: ISOOffsetDateTime;
  author: string;
  /** First line of the commit message. */
  message: string;
  hasDescription: boolean;
  merge: boolean;
  /** Counts after the analysis file filter: a docs-only commit can show 0 files. */
  filesChanged: number;
  linesAdded: number;
  linesDeleted: number;
  /** The commit on GitHub or GitLab; null on other platforms. */
  url: string | null;
}

/** One commit with its files: GET /analysis/{id}/commits/{hash}. */
export interface CommitDetails extends Commit {
  /** Rest of the commit message after the first line. */
  description: string | null;
  parents: string[];
  files: CommitFile[];
}

export interface CommitFile {
  path: string;
  /** Path before a rename, otherwise null. */
  oldPath: string | null;
  linesAdded: number;
  linesDeleted: number;
  binary: boolean;
  /** Whether the file is in the analysed repository, so its details can be opened. */
  existsInAnalysis: boolean;
}

/** Filters of the commit list; each one left out is not applied. */
export interface CommitFilters {
  author?: string;
  /** A file, or a folder matching every file under it. */
  path?: string;
  from?: ISODateString;
  to?: ISODateString;
  /** Text in the commit message, case ignored. */
  query?: string;
  /** False to leave merge commits out. */
  merges?: boolean;
}

export interface CommitPageRequest extends CommitFilters {
  /** Zero-based page number. */
  page?: number;
  /** Page size; the server caps it at 100. Defaults to 20. */
  size?: number;
}

/** A page of results as Spring Data serializes it; only the fields worth reading. */
export interface Page<T> {
  content: T[];
  /** Zero-based page number. */
  number: number;
  size: number;
  numberOfElements: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
  empty: boolean;
}
