import { marker } from '@jsverse/transloco-keys-manager/marker';

import type { ISODateString } from '@app/shared/utils';
import { ANALYSIS_VIEWS } from '../../../analysis-results-views.config';
import type { AnalysisView } from '../../../analysis-results-views.config';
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
  FALLBACK_DEVELOPER_COLOR,
} from '../../../utils/developer-colors/developer-colors.utils';
import {
  knowledgeRiskColor,
  knowledgeRiskGroup,
  knowledgeRiskKey,
} from '../knowledge-risk/knowledge-risk.utils';
import { HOTSPOT_COLOR, topHotspots } from '../top-hotspots/top-hotspots.utils';

/** How many owners a file's figure shows; the rest share one rectangle. */
export const MAX_OWNERS = 5;

/** The smallest share of a file, in percent, that gives a developer a rectangle of their own. */
export const MIN_OWNER_SHARE = 5;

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

/** A page of the analysis that tells more about a metric, with what to select there. */
export interface FileLink {
  /** The path of the page, relative to the analysis. */
  path: string;
  /** The name of the page. */
  pageKey: string;
  queryParams: Record<string, string>;
}

/** The pages that tell more about the file's metrics. */
export interface FileLinks {
  /** The file types, with the file's type selected; none when the type is not known. */
  type: FileLink | null;
  /** The recent changes, showing only the commits of the file. */
  commits: FileLink;
  codeAge: FileLink;
  hotspot: FileLink;
  knowledgeLoss: FileLink;
}

/** A short label summing the file up, as the Code City's views would show it. */
export interface Highlight {
  labelKey: string;
  color: string;
  /** The view that shows it, with the file's group selected. */
  link: FileLink;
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
    /** How likely the file is to be a hotspot, in percent. */
    value: number;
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
  /** The developer on the list of developers; none for the owners taken together. */
  link: FileLink | null;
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
  links: FileLinks;
  lines: { total: number; parts: LinePart[] } | null;
  activity: FileActivity;
  ownership: FileOwnership | null;
  quality: FileQuality | null;
}

/** The address of the linked page in the given analysis, for a router link. */
export function fileLinkUrl(analysisId: string, link: FileLink): string {
  return `/analysis/${encodeURIComponent(analysisId)}/${link.path}`;
}

export function repositoryContext(sources: RepositorySources, lang: string): RepositoryContext {
  const { summary, leadAuthors, hotspots, codeAges } = sources;
  const top = topHotspots(hotspots ?? [], lang);
  const staticAnalysis = summary?.details.staticAnalysis ?? null;

  return {
    analysisRange: summary ? analysisRange(summary) : null,
    authorActivity: new Map(summary?.authors.map((author) => [author.name, author.isActive])),
    developerColors: developerColors(countLeadAuthors(leadAuthors ?? []), lang),
    codeAges: (codeAges ?? []).map((item) => item.codeAgeDays).sort((a, b) => a - b),
    hotspotValues: (hotspots ?? []).map((item) => item.normalizedValue).sort((a, b) => a - b),
    hotspotByPath: new Map(hotspots?.map((item) => [item.path, item.normalizedValue])),
    hotspotPaths: new Set(top.map((item) => item.path)),
    hotspotThreshold: top.at(-1)?.normalizedValue ?? null,
    complexityPer100Lines:
      summary && staticAnalysis
        ? per100Lines(staticAnalysis.complexity, summary.details.statistics.codeLines)
        : null,
    duplicatedLinesDensity: staticAnalysis?.duplicatedLinesDensity ?? null,
  };
}

export function fileMetrics(details: FileDetails, context: RepositoryContext): FileMetrics {
  const { info, knowledge, staticAnalysis } = details;
  const activity = fileActivity(details, context);

  const highlights: Highlight[] = [];
  if (context.hotspotPaths.has(info.path)) {
    highlights.push({
      labelKey: marker('analysisResults.codeCity.explorer.highlights.hotspot'),
      color: toHex(HOTSPOT_COLOR),
      link: link(ANALYSIS_VIEWS.hotspots),
    });
  }
  highlights.push({
    labelKey: `analysisResults.codeStability.${activity.codeAge.category}`,
    color: activity.codeAge.color,
    link: link(ANALYSIS_VIEWS.codeStability, { category: activity.codeAge.category }),
  });
  if (knowledge) {
    highlights.push({
      labelKey: knowledgeRiskKey(knowledge.knowledgeRisk),
      color: toHex(knowledgeRiskColor(knowledge.knowledgeRisk)),
      link: link(ANALYSIS_VIEWS.ownershipRisks, {
        risk: knowledgeRiskGroup(knowledge.knowledgeRisk),
      }),
    });
  }

  return {
    directory: info.path.slice(0, Math.max(info.path.length - info.name.length, 0)),
    type: info.type,
    size: info.size,
    highlights,
    links: {
      type: info.type ? link(ANALYSIS_VIEWS.fileTypes, { type: info.type }) : null,
      commits: link(ANALYSIS_VIEWS.recentChanges, { path: info.path }),
      codeAge: link(ANALYSIS_VIEWS.codeAge),
      hotspot: link(ANALYSIS_VIEWS.hotspots),
      knowledgeLoss: link(ANALYSIS_VIEWS.abandonedCode),
    },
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

function link(view: AnalysisView, queryParams: Record<string, string> = {}): FileLink {
  return { path: view.path, pageKey: view.labelKey, queryParams };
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
            value: hotspot * 100,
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
 * The owners in the figure, most important first: the developers with a share of at least
 * MIN_OWNER_SHARE, as long as the figure has at most MAX_OWNERS rectangles. The owners left out
 * share a gray rectangle, which takes one of them. That rectangle also needs a share of at least
 * MIN_OWNER_SHARE: while it is smaller, the smallest owner shown joins it. The colors are the
 * developers' colors in the Code City, or gray for a developer without one.
 */
function owners(contributions: readonly AuthorContribution[], context: RepositoryContext): Owner[] {
  const sorted = [...contributions].sort((a, b) => b.percentage - a.percentage);
  const large = sorted.filter((contribution) => contribution.percentage >= MIN_OWNER_SHARE);
  const shown =
    large.length === sorted.length && sorted.length <= MAX_OWNERS
      ? sorted
      : large.slice(0, MAX_OWNERS - 1);
  const share = (group: readonly AuthorContribution[]) =>
    group.reduce((sum, contribution) => sum + contribution.percentage, 0);
  while (shown.length > 0 && shown.length < sorted.length) {
    if (share(sorted.slice(shown.length)) >= MIN_OWNER_SHARE) break;
    shown.pop();
  }
  const rest = sorted.slice(shown.length);

  const result: Owner[] = shown.map((contribution) => ({
    name: contribution.name,
    othersCount: 0,
    percentage: contribution.percentage,
    color: toHex(context.developerColors.get(contribution.name) ?? FALLBACK_DEVELOPER_COLOR),
    inactive: context.authorActivity.get(contribution.name) === false,
    link: link(ANALYSIS_VIEWS.developers, { developer: contribution.name }),
  }));

  if (rest.length > 0) {
    result.push({
      name: null,
      othersCount: rest.length,
      percentage: share(rest),
      color: toHex(FALLBACK_DEVELOPER_COLOR),
      inactive: false,
      link: null,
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
