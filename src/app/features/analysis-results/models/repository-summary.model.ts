import type { ISODateString, ISOLocalDateTime } from '@app/shared/utils';
import type { AuthorStatistics } from './author-statistics.model';

export interface RepositoryInfo {
  id: string;
  repositoryUrl: string;
  repositoryName: string;
  repositoryOwner: string;
  repositoryPlatform: string;
  analysisRangeStartDate: ISODateString;
  analysisRangeEndDate: ISODateString;
  analysisStartedAt: ISOLocalDateTime;
  analysisFinishedAt: ISOLocalDateTime;
  analysisTimeInSeconds: number;
}

export interface RepositoryStatistics {
  authors: number;
  activeAuthors: number;
  commits: number;
  files: number;
  codeLines: number;
  commentLines: number;
  blankLines: number;
  fileTypeStatistics: FileTypeStatistics[];
}

export interface FileTypeStatistics {
  fileType: string;
  files: number;
  codeLines: number;
  commentLines: number;
  blankLines: number;
}

export interface RepositoryStaticAnalysis {
  bugs: number;
  vulnerabilities: number;
  codeSmells: number;
  complexity: number;
  duplicatedLinesDensity: number;
}

export interface RepositoryTrends {
  date: ISODateString;
  commits: number;
  uniqueAuthors: number;
  activeAuthors: number;
  linesAdded: number;
  linesDeleted: number;
}

export interface RepositoryDetails {
  info: RepositoryInfo;
  statistics: RepositoryStatistics;
  staticAnalysis: RepositoryStaticAnalysis | null;
}

export interface RepositorySummary {
  details: RepositoryDetails;
  trends: RepositoryTrends[];
  authors: AuthorStatistics[];
}
