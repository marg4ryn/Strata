import { marker } from '@jsverse/transloco-keys-manager/marker';

import type { ISODateString } from '@app/shared/utils';
import type { CodeAgeDetails } from '../../../models/code-age.model';
import type { AuthorContribution, FileDetails } from '../../../models/file-details.model';
import type { Hotspot } from '../../../models/hotspots.model';
import type { LeadAuthorsDetails } from '../../../models/lead-authors.model';
import type { RepositorySummary } from '../../../models/repository-summary.model';
import { toHex } from '../color/color.utils';
import { codeAgeCategory, CODE_AGE_COLORS } from '../code-age-category/code-age-category.utils';
import type { CodeAgeCategory } from '../code-age-category/code-age-category.utils';
import {
  countLeadAuthors,
  developerColors,
  DEVELOPER_COLORS,
  FALLBACK_DEVELOPER_COLOR,
} from '../developer-colors/developer-colors.utils';
import { knowledgeRiskColor, knowledgeRiskKey } from '../knowledge-risk/knowledge-risk.utils';
import { HOTSPOT_COLOR, topHotspots } from '../top-hotspots/top-hotspots.utils';

/** How many owners a file's figure shows; the rest share one rectangle. */
export const MAX_OWNERS = 5;

/** The analysis's data that puts a file's metrics in context. Any of it may fail to load. */
export interface RepositorySources {
  summary: RepositorySummary | null;
  leadAuthors: readonly LeadAuthorsDetails[] | null;
  hotspots: readonly Hotspot[] | null;
  codeAges: readonly CodeAgeDetails[] | null;
}

/** What the file's metrics are compared with. */
export interface RepositoryContext {
  /** The analysed period, as timestamps. */
  analysisRange: { start: number; end: number } | null;
  /** Whether each author committed in the 6 months before the end of the analysis. */
  authorActivity: ReadonlyMap<string, boolean>;
  /** The colors of the developers in the Code City. */
  developerColors: ReadonlyMap<string, number>;
  /** The code age of every file, in ascending order. */
  codeAges: readonly number[];
  /** How likely every file is to be a hotspot, in ascending order. */
  hotspotValues: readonly number[];
  hotspotByPath: ReadonlyMap<string, number>;
  /** The files the Code City shows as hotspots. */
  hotspotPaths: ReadonlySet<string>;
  /** The lowest value of a hotspot. */
  hotspotThreshold: number | null;
  complexityPer100Lines: number | null;
  /** In percent. */
  duplicatedLinesDensity: number | null;
}

export const NO_CONTEXT: RepositoryContext = {
  analysisRange: null,
  authorActivity: new Map(),
  developerColors: new Map(),
  codeAges: [],
  hotspotValues: [],
  hotspotByPath: new Map(),
  hotspotPaths: new Set(),
  hotspotThreshold: null,
  complexityPer100Lines: null,
  duplicatedLinesDensity: null,
};

/** A place on a scale, from 0 to 1, and the place of what it is compared with. */
export interface ScaleValue {
  position: number;
  reference: number | null;
}

/** A short label summing the file up, as the Code City's views would show it. */
export interface Highlight {
  labelKey: string;
  valueKey: string | null;
  color: string;
}

export type LineKind = 'code' | 'comment' | 'blank';

export interface LinePart {
  kind: LineKind;
  lines: number;
  /** Of all the lines, from 0 to 1. */
  share: number;
}

export interface FileActivity {
  firstCommit: ISODateString;
  lastCommit: ISODateString;
  /** Where the file's history lies in the analysed period, from 0 to 1. */
  timeline: { start: number; end: number; from: number; to: number } | null;
  totalCommits: number | null;
  commitsLastYear: number;
  commitsLastMonth: number;
  codeAge: {
    days: number;
    category: CodeAgeCategory;
    color: string;
    /** The percentage of files changed more recently. */
    olderThan: number | null;
  };
  hotspot: {
    /** The percentage of files less likely to be a hotspot. */
    above: number;
    scale: ScaleValue;
  } | null;
}

export interface Owner {
  /** Null for the owners left out of the figure, taken together. */
  name: string | null;
  othersCount: number;
  percentage: number;
  color: string;
  inactive: boolean;
  commits: number;
  linesAdded: number;
}

export interface FileOwnership {
  owners: Owner[];
  anyInactive: boolean;
  authors: number;
  activeAuthors: number | null;
  /** In percent. */
  knowledgeLoss: number;
}

export type IssueKind = 'bugs' | 'vulnerabilities' | 'codeSmells';

export interface Issue {
  kind: IssueKind;
  count: number;
  severity: 'none' | 'warning' | 'danger';
}

export interface ComparedValue {
  value: number;
  /** The repository's value, when it is known. */
  repository: number | null;
  scale: ScaleValue | null;
}

export interface FileQuality {
  issues: Issue[];
  complexity: number;
  complexityPer100Lines: ComparedValue | null;
  duplicatedLinesDensity: ComparedValue;
}

/** A file's metrics, ready to be shown. */
export interface FileMetrics {
  directory: string;
  type: string | null;
  size: string;
  highlights: Highlight[];
  lines: { total: number; parts: LinePart[] } | null;
  activity: FileActivity;
  ownership: FileOwnership | null;
  quality: FileQuality | null;
}

export function repositoryContext(sources: RepositorySources, lang: string): RepositoryContext {
  const { summary, leadAuthors, hotspots, codeAges } = sources;
  const top = topHotspots(hotspots ?? [], lang);

  return {
    analysisRange: summary ? analysisRange(summary) : null,
    authorActivity: new Map(summary?.authors.map((author) => [author.name, author.isActive])),
    developerColors: developerColors(countLeadAuthors(leadAuthors ?? []), lang),
    codeAges: (codeAges ?? []).map((item) => item.codeAgeDays).sort((a, b) => a - b),
    hotspotValues: (hotspots ?? []).map((item) => item.normalizedValue).sort((a, b) => a - b),
    hotspotByPath: new Map(hotspots?.map((item) => [item.path, item.normalizedValue])),
    hotspotPaths: new Set(top.map((item) => item.path)),
    hotspotThreshold: top.at(-1)?.normalizedValue ?? null,
    complexityPer100Lines: summary
      ? per100Lines(summary.details.staticAnalysis.complexity, summary.details.statistics.codeLines)
      : null,
    duplicatedLinesDensity: summary?.details.staticAnalysis.duplicatedLinesDensity ?? null,
  };
}

export function fileMetrics(details: FileDetails, context: RepositoryContext): FileMetrics {
  const { info, knowledge, staticAnalysis } = details;
  const activity = fileActivity(details, context);

  const highlights: Highlight[] = [];
  if (context.hotspotPaths.has(info.path)) {
    highlights.push({
      labelKey: marker('analysisResults.codeCity.explorer.highlights.hotspot'),
      valueKey: null,
      color: toHex(HOTSPOT_COLOR),
    });
  }
  highlights.push({
    labelKey: marker('analysisResults.codeCity.explorer.highlights.codeStability'),
    valueKey: `analysisResults.codeStability.${activity.codeAge.category}`,
    color: activity.codeAge.color,
  });
  if (knowledge) {
    highlights.push({
      labelKey: marker('analysisResults.codeCity.explorer.highlights.ownership'),
      valueKey: knowledgeRiskKey(knowledge.knowledgeRisk),
      color: toHex(knowledgeRiskColor(knowledge.knowledgeRisk)),
    });
  }

  return {
    directory: info.path.slice(0, Math.max(info.path.length - info.name.length, 0)),
    type: info.type,
    size: info.size,
    highlights,
    lines: fileLines(details),
    activity,
    ownership: knowledge
      ? {
          owners: owners(knowledge.contributions, context),
          anyInactive: knowledge.contributions.some(
            (c) => context.authorActivity.get(c.name) === false,
          ),
          authors: knowledge.authors,
          activeAuthors: knowledge.activeAuthors,
          knowledgeLoss: knowledge.knowledgeLoss,
        }
      : null,
    quality: staticAnalysis
      ? {
          issues: [
            issue('bugs', staticAnalysis.bugs, 'danger'),
            issue('vulnerabilities', staticAnalysis.vulnerabilities, 'danger'),
            issue('codeSmells', staticAnalysis.codeSmells, 'warning'),
          ],
          complexity: staticAnalysis.complexity,
          complexityPer100Lines: compareComplexity(
            staticAnalysis.complexity,
            info.codeLines,
            context,
          ),
          duplicatedLinesDensity: compared(
            staticAnalysis.duplicatedLinesDensity,
            context.duplicatedLinesDensity,
          ),
        }
      : null,
  };
}

function analysisRange(summary: RepositorySummary): RepositoryContext['analysisRange'] {
  const start = Date.parse(summary.details.info.analysisRangeStartDate);
  const end = Date.parse(summary.details.info.analysisRangeEndDate);
  return Number.isFinite(start) && Number.isFinite(end) && end > start ? { start, end } : null;
}

function fileLines(details: FileDetails): FileMetrics['lines'] {
  const { totalLines, codeLines, commentLines, blankLines } = details.info;
  const counts: [LineKind, number | null][] = [
    ['code', codeLines],
    ['comment', commentLines],
    ['blank', blankLines],
  ];
  const known = counts.filter((entry): entry is [LineKind, number] => entry[1] !== null);
  if (known.length === 0) return totalLines === null ? null : { total: totalLines, parts: [] };

  const sum = known.reduce((total, [, lines]) => total + lines, 0);
  return {
    total: totalLines ?? sum,
    parts: known.map(([kind, lines]) => ({ kind, lines, share: sum > 0 ? lines / sum : 0 })),
  };
}

function fileActivity(details: FileDetails, context: RepositoryContext): FileActivity {
  const { info } = details;
  const category = codeAgeCategory(info.codeAgeDays);
  const hotspot = context.hotspotByPath.get(info.path);

  return {
    firstCommit: info.firstCommitDate,
    lastCommit: info.lastCommitDate,
    timeline: timeline(info.firstCommitDate, info.lastCommitDate, context),
    totalCommits: info.totalCommits,
    commitsLastYear: info.commitsLastYear,
    commitsLastMonth: info.commitsLastMonth,
    codeAge: {
      days: info.codeAgeDays,
      category,
      color: toHex(CODE_AGE_COLORS[category]),
      olderThan:
        context.codeAges.length > 0 ? percentBelow(context.codeAges, info.codeAgeDays) : null,
    },
    hotspot:
      hotspot === undefined
        ? null
        : {
            above: percentBelow(context.hotspotValues, hotspot),
            scale: {
              position: percentBelow(context.hotspotValues, hotspot) / 100,
              reference:
                context.hotspotThreshold === null
                  ? null
                  : percentBelow(context.hotspotValues, context.hotspotThreshold) / 100,
            },
          },
  };
}

function timeline(
  firstCommit: ISODateString,
  lastCommit: ISODateString,
  context: RepositoryContext,
): FileActivity['timeline'] {
  const range = context.analysisRange;
  const first = Date.parse(firstCommit);
  const last = Date.parse(lastCommit);
  if (range === null || !Number.isFinite(first) || !Number.isFinite(last)) return null;

  const place = (time: number) => clamp((time - range.start) / (range.end - range.start));
  return { start: range.start, end: range.end, from: place(first), to: place(last) };
}

/**
 * The owners in the figure, most important first. The colors are the developers' colors in the
 * Code City, unless two owners would share one; the owners left out share a gray rectangle.
 */
function owners(contributions: readonly AuthorContribution[], context: RepositoryContext): Owner[] {
  const sorted = [...contributions].sort((a, b) => b.percentage - a.percentage);
  const shown = sorted.length > MAX_OWNERS ? sorted.slice(0, MAX_OWNERS - 1) : sorted;
  const rest = sorted.slice(shown.length);

  const used = new Set<number>();
  const result: Owner[] = shown.map((contribution) => {
    const preferred = context.developerColors.get(contribution.name);
    const color =
      preferred !== undefined && !used.has(preferred)
        ? preferred
        : (DEVELOPER_COLORS.find((candidate) => !used.has(candidate)) ?? FALLBACK_DEVELOPER_COLOR);
    used.add(color);

    return {
      name: contribution.name,
      othersCount: 0,
      percentage: contribution.percentage,
      color: toHex(color),
      inactive: context.authorActivity.get(contribution.name) === false,
      commits: contribution.commits,
      linesAdded: contribution.linesAdded,
    };
  });

  if (rest.length > 0) {
    result.push({
      name: null,
      othersCount: rest.length,
      percentage: rest.reduce((sum, c) => sum + c.percentage, 0),
      color: toHex(FALLBACK_DEVELOPER_COLOR),
      inactive: false,
      commits: rest.reduce((sum, c) => sum + c.commits, 0),
      linesAdded: rest.reduce((sum, c) => sum + c.linesAdded, 0),
    });
  }

  return result;
}

function issue(kind: IssueKind, count: number, severity: 'warning' | 'danger'): Issue {
  return { kind, count, severity: count > 0 ? severity : 'none' };
}

function compareComplexity(
  complexity: number,
  codeLines: number | null,
  context: RepositoryContext,
): ComparedValue | null {
  const value = codeLines === null ? null : per100Lines(complexity, codeLines);
  return value === null ? null : compared(value, context.complexityPer100Lines);
}

/**
 * A value on a scale from 0 to twice the repository's value, which is in the middle. Values
 * beyond it stay at the end of the scale.
 */
function compared(value: number, repository: number | null): ComparedValue {
  return {
    value,
    repository,
    scale:
      repository !== null && repository > 0
        ? { position: clamp(value / (2 * repository)), reference: 0.5 }
        : null,
  };
}

function per100Lines(value: number, codeLines: number): number | null {
  return codeLines > 0 ? (value / codeLines) * 100 : null;
}

/** The percentage of the values (in ascending order) that are lower than the given one. */
function percentBelow(sorted: readonly number[], value: number): number {
  if (sorted.length === 0) return 0;

  let low = 0;
  let high = sorted.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (sorted[middle] < value) low = middle + 1;
    else high = middle;
  }
  return (low / sorted.length) * 100;
}

function clamp(value: number): number {
  return Math.min(Math.max(value, 0), 1);
}
