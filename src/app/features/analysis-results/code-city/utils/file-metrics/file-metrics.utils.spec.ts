import type { AuthorContribution, FileDetails } from '../../../models/file-details.model';
import type { RepositorySummary } from '../../../models/repository-summary.model';
import {
  DEVELOPER_COLORS,
  FALLBACK_DEVELOPER_COLOR,
} from '../../../utils/developer-colors/developer-colors.utils';
import { toHex } from '../color/color.utils';
import {
  fileLinkUrl,
  fileMetrics,
  MAX_OWNERS,
  NO_CONTEXT,
  repositoryContext,
} from './file-metrics.utils';
import type { RepositorySources } from './file-metrics.utils';

function details(overrides: Partial<FileDetails> = {}): FileDetails {
  return {
    info: {
      path: 'src/app/main.ts',
      name: 'main.ts',
      type: 'TypeScript',
      size: '2 KB',
      url: 'https://github.com/owner/repo/blob/main/src/app/main.ts',
      totalLines: 100,
      codeLines: 70,
      commentLines: 20,
      blankLines: 10,
      totalCommits: 12,
      commitsLastMonth: 1,
      commitsLastYear: 5,
      firstCommitDate: '2024-04-01',
      lastCommitDate: '2024-10-01',
      codeAgeDays: 120,
    },
    knowledge: {
      totalLinesAdded: 300,
      leadAuthor: 'Anna',
      leadAuthorPercentage: 60,
      authors: 2,
      activeAuthors: 1,
      knowledgeLoss: 40,
      knowledgeRisk: 'SINGLE_OWNER',
      contributions: [contribution('Bob', 40), contribution('Anna', 60)],
    },
    staticAnalysis: {
      bugs: 0,
      vulnerabilities: 2,
      codeSmells: 3,
      complexity: 14,
      duplicatedLinesDensity: 6,
    },
    ...overrides,
  };
}

function contribution(name: string, percentage: number): AuthorContribution {
  return { name, percentage, linesAdded: percentage * 10, commits: percentage / 10 };
}

function summary(): RepositorySummary {
  return {
    details: {
      info: { analysisRangeStartDate: '2024-01-01', analysisRangeEndDate: '2025-01-01' },
      statistics: { codeLines: 10_000 },
      staticAnalysis: { complexity: 1_000, duplicatedLinesDensity: 3 },
    },
    trends: [],
    authors: [
      { name: 'Anna', isActive: true },
      { name: 'Bob', isActive: false },
    ],
  } as unknown as RepositorySummary;
}

function sources(overrides: Partial<RepositorySources> = {}): RepositorySources {
  return {
    summary: summary(),
    leadAuthors: [
      { path: 'a.ts', leadAuthor: 'Bob' },
      { path: 'b.ts', leadAuthor: 'Bob' },
      { path: 'c.ts', leadAuthor: 'Anna' },
    ],
    hotspots: Array.from({ length: 10 }, (_, i) => ({ path: `f${i}.ts`, normalizedValue: i / 10 })),
    codeAges: [10, 50, 100, 200, 400].map((codeAgeDays, i) => ({
      path: `f${i}.ts`,
      codeAgeDays,
      normalizedValue: 0,
    })),
    ...overrides,
  };
}

function metrics(file = details(), from = sources()) {
  return fileMetrics(file, repositoryContext(from, 'en'));
}

describe('repositoryContext', () => {
  it('compares with nothing when none of the data of the repository could be loaded', () => {
    const none = { summary: null, leadAuthors: null, hotspots: null, codeAges: null };

    expect(repositoryContext(none, 'en')).toEqual(NO_CONTEXT);
  });
});

describe('fileMetrics', () => {
  describe('the file', () => {
    it('gives the folder of the file, for its name is in the title', () => {
      expect(metrics().directory).toBe('src/app/');
      expect(metrics(details({ info: { ...details().info, path: 'main.ts' } })).directory).toBe('');
    });

    it('splits the lines into code, comments and blank lines', () => {
      expect(metrics().lines).toEqual({
        total: 100,
        parts: [
          { kind: 'code', lines: 70, share: 0.7 },
          { kind: 'comment', lines: 20, share: 0.2 },
          { kind: 'blank', lines: 10, share: 0.1 },
        ],
      });
    });

    it('leaves out the kinds of lines that were not counted', () => {
      const file = details({
        info: { ...details().info, totalLines: null, commentLines: null, blankLines: null },
      });

      expect(metrics(file).lines).toEqual({
        total: 70,
        parts: [{ kind: 'code', lines: 70, share: 1 }],
      });
    });

    it('gives no share to lines of a file that has none', () => {
      const file = details({
        info: { ...details().info, totalLines: 0, codeLines: 0, commentLines: 0, blankLines: 0 },
      });

      expect(metrics(file).lines).toEqual({
        total: 0,
        parts: [
          { kind: 'code', lines: 0, share: 0 },
          { kind: 'comment', lines: 0, share: 0 },
          { kind: 'blank', lines: 0, share: 0 },
        ],
      });
    });

    it('has no lines for a file whose lines were not counted', () => {
      const info = { ...details().info, codeLines: null, commentLines: null, blankLines: null };

      expect(metrics(details({ info: { ...info, totalLines: null } })).lines).toBeNull();
      expect(metrics(details({ info: { ...info, totalLines: 5 } })).lines).toEqual({
        total: 5,
        parts: [],
      });
    });
  });

  describe('highlights', () => {
    it('sum the file up as the views of the Code City show it', () => {
      expect(metrics().highlights).toEqual([
        {
          labelKey: 'analysisResults.codeStability.mid',
          color: '#bf1b1b',
          link: {
            path: 'code-city/code-stability',
            pageKey: 'analysisResults.navbar.codeStability',
            queryParams: { category: 'mid' },
          },
        },
        {
          labelKey: 'analysisResults.codeCity.explorer.metrics.knowledgeRisk.values.singleOwner',
          color: '#6b9bd1',
          link: {
            path: 'code-city/knowledge-risks',
            pageKey: 'analysisResults.navbar.ownershipRisks',
            queryParams: { risk: 'SINGLE_OWNER' },
          },
        },
      ]);
    });

    it('start with a hotspot, when the file is one', () => {
      const file = details({ info: { ...details().info, path: 'f9.ts', name: 'f9.ts' } });

      expect(metrics(file).highlights[0]).toEqual({
        labelKey: 'analysisResults.codeCity.explorer.highlights.hotspot',
        color: '#bf1b1b',
        link: {
          path: 'code-city/hotspots',
          pageKey: 'analysisResults.navbar.hotspots',
          queryParams: {},
        },
      });
    });

    it('lead to the unknown risk for a risk the app does not know', () => {
      const knowledge = { ...details().knowledge!, knowledgeRisk: 'SHARED' as 'UNKNOWN' };

      expect(metrics(details({ knowledge })).highlights[1].link.queryParams).toEqual({
        risk: 'UNKNOWN',
      });
    });

    it('leave out the ownership of a file without its history', () => {
      expect(metrics(details({ knowledge: null })).highlights).toHaveLength(1);
    });
  });

  describe('links', () => {
    it('lead from the metrics to the pages that show them', () => {
      const { links } = metrics();

      expect(links.type).toEqual({
        path: 'code-city/file-types',
        pageKey: 'analysisResults.navbar.fileTypes',
        queryParams: { type: 'TypeScript' },
      });
      expect(links.commits).toEqual({
        path: 'recent-changes',
        pageKey: 'analysisResults.navbar.recentChanges',
        queryParams: { path: 'src/app/main.ts' },
      });
      expect(links.codeAge.path).toBe('code-city/code-age');
      expect(links.hotspot.path).toBe('code-city/hotspots');
      expect(links.knowledgeLoss.path).toBe('code-city/abandoned-code');
    });

    it('are addressed within the analysis', () => {
      expect(fileLinkUrl('analysis-1', metrics().links.codeAge)).toBe(
        '/analysis/analysis-1/code-city/code-age',
      );
    });

    it('lead to no file type when the type is not known', () => {
      const file = details({ info: { ...details().info, type: null } });

      expect(metrics(file).links.type).toBeNull();
    });
  });

  describe('activity', () => {
    it('places the file history in the analysed period', () => {
      const timeline = metrics().activity.timeline!;

      expect(timeline.from).toBeCloseTo(91 / 366);
      expect(timeline.to).toBeCloseTo(274 / 366);
      expect(timeline.start).toBe(Date.parse('2024-01-01'));
      expect(timeline.end).toBe(Date.parse('2025-01-01'));
    });

    it('keeps a history beyond the analysed period at its ends', () => {
      const file = details({
        info: { ...details().info, firstCommitDate: '2020-01-01', lastCommitDate: '2026-01-01' },
      });

      expect(metrics(file).activity.timeline).toMatchObject({ from: 0, to: 1 });
    });

    it('has no timeline without the analysed period', () => {
      expect(metrics(details(), sources({ summary: null })).activity.timeline).toBeNull();
    });

    it('has no timeline when the analysed period does not make sense', () => {
      const reversed = summary();
      reversed.details.info.analysisRangeStartDate = '2025-01-01';
      reversed.details.info.analysisRangeEndDate = '2024-01-01';

      expect(metrics(details(), sources({ summary: reversed })).activity.timeline).toBeNull();
    });

    it('compares the age of the code with the other files', () => {
      expect(metrics().activity.codeAge).toEqual({
        days: 120,
        category: 'mid',
        color: '#bf1b1b',
        olderThan: 60,
      });
    });

    it('does not compare the age of the code when the other files are unknown', () => {
      expect(metrics(details(), sources({ codeAges: null })).activity.codeAge.olderThan).toBeNull();
    });

    it('places the file among the hotspots, with the threshold of the hotspots', () => {
      const file = details({ info: { ...details().info, path: 'f7.ts', name: 'f7.ts' } });

      // 2 of 10 files are hotspots: f8 and f9.
      expect(metrics(file).activity.hotspot).toEqual({
        value: expect.closeTo(70),
        above: 70,
        scale: { position: 0.7, reference: 0.8 },
      });
    });

    it('has no hotspot place for a file the hotspots do not list', () => {
      expect(metrics().activity.hotspot).toBeNull();
    });
  });

  describe('ownership', () => {
    it('lists the owners by their share, in their colors of the Code City', () => {
      const [anna, bob] = metrics().ownership!.owners;

      expect(anna).toEqual({
        name: 'Anna',
        othersCount: 0,
        percentage: 60,
        color: toHex(DEVELOPER_COLORS[1]),
        inactive: false,
        link: {
          path: 'developers',
          pageKey: 'analysisResults.navbar.developerList',
          queryParams: { developer: 'Anna' },
        },
      });
      expect(bob).toMatchObject({ name: 'Bob', color: toHex(DEVELOPER_COLORS[0]) });
    });

    it('marks the owners who stopped committing', () => {
      const ownership = metrics().ownership!;

      expect(ownership.owners.map((owner) => owner.inactive)).toEqual([false, true]);
      expect(ownership.anyInactive).toBe(true);
    });

    it('marks no one when it is not known who is active', () => {
      const ownership = metrics(details(), sources({ summary: null })).ownership!;

      expect(ownership.anyInactive).toBe(false);
    });

    it('keeps the colors of the Code City even when two owners share one', () => {
      // The palette has run out of colors: Anna's color in the Code City is also dev0's.
      const leadAuthors = [
        ...DEVELOPER_COLORS.map((_, i) => ({ path: `x${i}.ts`, leadAuthor: `dev${i}` })),
        ...DEVELOPER_COLORS.map((_, i) => ({ path: `y${i}.ts`, leadAuthor: `dev${i}` })),
        { path: 'a.ts', leadAuthor: 'Anna' },
      ];
      const file = details({
        knowledge: {
          ...details().knowledge!,
          contributions: [contribution('dev0', 60), contribution('Anna', 40)],
        },
      });

      const colors = metrics(file, sources({ leadAuthors })).ownership!.owners.map((o) => o.color);

      expect(colors).toEqual([toHex(DEVELOPER_COLORS[0]), toHex(DEVELOPER_COLORS[0])]);
    });

    it('colors an owner without a color in the Code City gray', () => {
      const file = details({
        knowledge: {
          ...details().knowledge!,
          contributions: [contribution('Anna', 60), contribution('Nobody', 40)],
        },
      });

      const colors = metrics(file).ownership!.owners.map((o) => o.color);

      expect(colors[1]).toBe(toHex(FALLBACK_DEVELOPER_COLOR));
    });

    it('takes the owners beyond the first ones together', () => {
      const contributions = [50, 20, 10, 8, 7, 5].map((share, i) => contribution(`dev${i}`, share));
      const file = details({ knowledge: { ...details().knowledge!, contributions } });

      const owners = metrics(file).ownership!.owners;

      expect(owners).toHaveLength(MAX_OWNERS);
      expect(owners.at(-1)).toEqual({
        name: null,
        othersCount: 2,
        percentage: 12,
        color: toHex(FALLBACK_DEVELOPER_COLOR),
        inactive: false,
        link: null,
      });
    });

    it('takes the owners with less than 5% together', () => {
      const contributions = [80, 10, 3, 2].map((share, i) => contribution(`dev${i}`, share));
      const file = details({ knowledge: { ...details().knowledge!, contributions } });

      const owners = metrics(file).ownership!.owners;

      expect(owners.map((owner) => owner.name)).toEqual(['dev0', 'dev1', null]);
      expect(owners.at(-1)).toMatchObject({ othersCount: 2, percentage: 5 });
    });

    it('adds the smallest owners to the others until they have at least 5%', () => {
      const contributions = [80, 16, 3, 1].map((share, i) => contribution(`dev${i}`, share));
      const file = details({ knowledge: { ...details().knowledge!, contributions } });

      const owners = metrics(file).ownership!.owners;

      expect(owners.map((owner) => owner.name)).toEqual(['dev0', null]);
      expect(owners.at(-1)).toMatchObject({ othersCount: 3, percentage: 20 });
    });

    it('gives the authors and the loss of knowledge', () => {
      expect(metrics().ownership).toMatchObject({
        authors: 2,
        activeAuthors: 1,
        knowledgeLoss: 40,
      });
    });

    it('is left out without the history of the file', () => {
      expect(metrics(details({ knowledge: null })).ownership).toBeNull();
    });
  });

  describe('quality', () => {
    it('tells the issues found apart from the ones that were not', () => {
      expect(metrics().quality!.issues).toEqual([
        { kind: 'bugs', count: 0, severity: 'none' },
        { kind: 'vulnerabilities', count: 2, severity: 'danger' },
        { kind: 'codeSmells', count: 3, severity: 'warning' },
      ]);
    });

    it('compares the complexity per 100 lines of code with the repository', () => {
      // 14 per 70 lines is 20 per 100; the repository has 10 per 100.
      expect(metrics().quality!.complexityPer100Lines).toEqual({
        value: 20,
        repository: 10,
        scale: { position: 1, reference: 0.5 },
      });
    });

    it('compares the duplication with the repository', () => {
      expect(metrics().quality!.duplicatedLinesDensity).toEqual({
        value: 6,
        repository: 3,
        scale: { position: 1, reference: 0.5 },
      });

      const file = details({
        staticAnalysis: { ...details().staticAnalysis!, duplicatedLinesDensity: 1.5 },
      });
      expect(metrics(file).quality!.duplicatedLinesDensity.scale).toEqual({
        position: 0.25,
        reference: 0.5,
      });
    });

    it('shows the values without a scale when the repository has nothing to compare with', () => {
      const quality = fileMetrics(details(), NO_CONTEXT).quality!;

      expect(quality.complexityPer100Lines).toEqual({ value: 20, repository: null, scale: null });
      expect(quality.duplicatedLinesDensity).toEqual({ value: 6, repository: null, scale: null });
    });

    it('shows the values without a scale when the repository has no static analysis', () => {
      const withNull = summary();
      withNull.details.staticAnalysis = null;
      const missing = summary();
      delete (missing.details as Partial<typeof missing.details>).staticAnalysis;

      for (const from of [withNull, missing]) {
        const quality = metrics(details(), sources({ summary: from })).quality!;
        expect(quality.complexityPer100Lines).toEqual({ value: 20, repository: null, scale: null });
        expect(quality.duplicatedLinesDensity).toEqual({ value: 6, repository: null, scale: null });
      }
    });

    it('has no complexity per line for a file without lines of code', () => {
      const file = details({ info: { ...details().info, codeLines: 0 } });

      expect(metrics(file).quality!.complexityPer100Lines).toBeNull();
    });

    it('is left out without a static analysis', () => {
      expect(metrics(details({ staticAnalysis: null })).quality).toBeNull();
    });
  });
});
