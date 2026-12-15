import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import type { ComponentFixture } from '@angular/core/testing';
import { Chart } from 'chart.js';

import { getTranslocoModule } from '@app/core/transloco';
import { provideAnalysisCharts } from '../../../ui/charts/charts.providers';
import { AnalysisResultsFacade } from '../../../analysis-results.facade';
import type { RepositorySummary } from '../../../models/repository-summary.model';
import { RepositoryDetailsComponent } from './repository-details.component';

/** Both trend days fall in the week starting on Monday, December 29th, 2025. */
const SUMMARY: RepositorySummary = {
  details: {
    info: {
      id: 'analysis-1',
      repositoryUrl: 'https://github.com/example/repository',
      repositoryName: 'repository',
      repositoryOwner: 'example',
      repositoryPlatform: 'GitHub',
      analysisRangeStartDate: '2026-01-01',
      analysisRangeEndDate: '2026-01-31',
      analysisStartedAt: '2026-02-01T10:00:00.000',
      analysisFinishedAt: '2026-02-01T10:01:00.000',
      analysisTimeInSeconds: 60,
    },
    statistics: {
      authors: 3,
      activeAuthors: 2,
      commits: 10,
      files: 8,
      codeLines: 100,
      commentLines: 20,
      blankLines: 10,
      fileTypeStatistics: [
        { fileType: 'TypeScript', files: 5, codeLines: 70, commentLines: 15, blankLines: 5 },
        { fileType: 'HTML', files: 3, codeLines: 30, commentLines: 5, blankLines: 5 },
      ],
    },
    staticAnalysis: {
      bugs: 0,
      vulnerabilities: 2,
      codeSmells: 3,
      complexity: 4,
      duplicatedLinesDensity: 12.5,
    },
  },
  trends: [
    {
      date: '2026-01-03',
      commits: 2,
      uniqueAuthors: 1,
      activeAuthors: 1,
      linesAdded: 10,
      linesDeleted: 3,
    },
    {
      date: '2026-01-01',
      commits: 4,
      uniqueAuthors: 2,
      activeAuthors: 2,
      linesAdded: 20,
      linesDeleted: 5,
    },
  ],
  authors: [
    {
      name: 'Ada Lovelace',
      emails: ['ada@example.com'],
      firstCommitDate: '2026-01-01',
      lastCommitDate: '2026-01-03',
      isActive: true,
      daysSinceLastCommit: 0,
      commits: 6,
      linesAdded: 20,
      linesDeleted: 4,
      existingFilesModified: 2,
      filesAsLeadAuthor: 3,
    },
  ],
};

/**
 * The page is rendered with its real sections and charts. Only the facade is faked. Drawing
 * the charts is slow, so each test renders the page once.
 */
describe('RepositoryDetailsComponent', () => {
  let fixture: ComponentFixture<RepositoryDetailsComponent>;
  let getRepositorySummary: ReturnType<typeof vi.fn<(id: string) => Promise<RepositorySummary>>>;

  beforeEach(() => {
    getRepositorySummary = vi.fn(async () => SUMMARY);

    TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
      providers: [
        { provide: AnalysisResultsFacade, useValue: { getRepositorySummary } },
        provideAnalysisCharts(),
        provideRouter([]),
      ],
    });
  });

  /** Opens the page and waits until the summary is shown. */
  async function open(summary = SUMMARY): Promise<HTMLElement> {
    getRepositorySummary.mockResolvedValue(summary);
    fixture = TestBed.createComponent(RepositoryDetailsComponent);
    fixture.componentRef.setInput('id', 'analysis-1');
    const element: HTMLElement = fixture.nativeElement;

    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(element.querySelector('.repository-details')).not.toBeNull();
    });
    return element;
  }

  function text(element: Element): string {
    return element.textContent!.replace(/\s+/g, ' ').trim();
  }

  /** Each list section as its title and rows of label and value. */
  function lists(element: HTMLElement) {
    return Array.from(element.querySelectorAll('app-list-section'), (section) => ({
      title: text(section.querySelector('h2')!),
      rows: Array.from(section.querySelectorAll('dl > div'), (row) => [
        text(row.querySelector('dt')!),
        text(row.querySelector('dd')!),
      ]),
    }));
  }

  /** Each chart section as its title and the labels and data Chart.js received. */
  function charts(element: HTMLElement) {
    const sections = 'app-doughnut-chart-section, app-line-chart-section, app-bar-chart-section';
    return Array.from(element.querySelectorAll(sections), (section) => {
      const canvas = section.querySelector('canvas');
      const chart = canvas && Chart.getChart(canvas)!;
      return {
        // The heading also holds the period dropdown, so read the title on its own.
        title: text(section.querySelector('.section-title__label')!),
        labels: chart?.data.labels,
        data: chart?.data.datasets.map((dataset) => dataset.data),
        noData: section.querySelector('[class$="__no-data"]') !== null,
      };
    });
  }

  /** Each table section as its title, column headers and rows. */
  function tables(element: HTMLElement) {
    return Array.from(element.querySelectorAll('app-table-section'), (section) => ({
      title: text(section.querySelector('h2')!),
      headers: Array.from(section.querySelectorAll('th'), text),
      rows: Array.from(section.querySelectorAll('tbody tr'), (row) =>
        Array.from(row.querySelectorAll('td'), text),
      ),
    }));
  }

  it('loads the summary of the analysis', async () => {
    await open();

    expect(getRepositorySummary).toHaveBeenCalledWith('analysis-1');
  });

  it('shows the analysis, the statistics and the code quality of the repository', async () => {
    const element = await open();

    const analysis = element.querySelector('app-analysis-section')!;
    expect(text(analysis.querySelector('h2')!)).toBe('About the analysis');
    // The pieces of a value are shown apart, so their text is joined by spaces.
    const pieces = (element: Element) => {
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      const found: string[] = [];
      while (walker.nextNode()) found.push(walker.currentNode.textContent!);
      return found.join(' ').replace(/\s+/g, ' ').trim();
    };
    expect(
      Array.from(analysis.querySelectorAll('.analysis-section__fact'), (fact) => [
        text(fact.querySelector('dt')!),
        pieces(fact.querySelector('dd')!),
      ]),
    ).toEqual([
      ['Repository', 'example/repository GitHub'],
      ['Analysed period', 'Jan 1, 2026 – Jan 31, 2026'],
      ['Started', 'Feb 1, 2026, 10:00:00 AM Took 1m 0s'],
      ['Analysis ID', 'analysis-1'],
    ]);

    expect(lists(element)).toEqual([
      {
        title: 'Repository statistics',
        rows: [
          ['Unique authors', '3'],
          ['Active authors', '2'],
          ['Commits', '10'],
          ['Files', '8'],
          ['File types', '2'],
        ],
      },
      {
        title: 'Code quality',
        rows: [
          ['Bugs', '0'],
          ['Vulnerabilities', '2'],
          ['Code smells', '3'],
          ['Complexity', '4'],
          ['Duplicated lines density', '12.5%'],
        ],
      },
    ]);

    const link = element.querySelector<HTMLAnchorElement>('.analysis-section__platform')!;
    expect(link.href).toBe('https://github.com/example/repository');
    expect(link.title).toBe('Open repository example/repository');
  });

  it('shows the code breakdown and the trends by week in charts', async () => {
    const element = await open();

    expect(charts(element)).toEqual([
      {
        title: 'Number of lines',
        labels: ['Code', 'Comments', 'Blank'],
        data: [[100, 20, 10]],
        noData: false,
      },
      { title: 'Authors', labels: ['December 29'], data: [[2], [2]], noData: false },
      { title: 'Commits', labels: ['December 29'], data: [[6]], noData: false },
      // The total grows by the lines added minus the lines deleted, day by day: 15, then 22.
      { title: 'Change dynamics', labels: ['December 29'], data: [[22], [38]], noData: false },
      { title: 'Code churn', labels: ['December 29'], data: [[30], [-8]], noData: false },
    ]);
  });

  it('lists the file types in a table', async () => {
    const element = await open();

    expect(tables(element)).toEqual([
      {
        title: 'File Types',
        headers: [
          'File Type',
          '▲ Number of files',
          'Lines of code',
          'Blank lines',
          'Comment lines',
        ],
        rows: [
          ['TypeScript', '5', '70', '5', '15'],
          ['HTML', '3', '30', '5', '5'],
        ],
      },
    ]);
  });

  it('lists the file types with the most files first', async () => {
    const [typeScript, html] = SUMMARY.details.statistics.fileTypeStatistics;
    const element = await open({
      ...SUMMARY,
      details: {
        ...SUMMARY.details,
        statistics: { ...SUMMARY.details.statistics, fileTypeStatistics: [html, typeScript] },
      },
    });

    const [fileTypes] = tables(element);
    expect(fileTypes.rows.map(([type]) => type)).toEqual(['TypeScript', 'HTML']);
    expect(element.querySelectorAll('th')[1].getAttribute('aria-sort')).toBe('descending');
  });

  it('opens the file types in the code city with the clicked type highlighted', async () => {
    const element = await open();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    element.querySelector<HTMLElement>('.repository-details__file-types tbody tr')!.click();

    expect(navigate).toHaveBeenCalledWith(['../code-city/file-types'], {
      relativeTo: expect.anything(),
      queryParams: { type: 'TypeScript' },
    });
  });

  it('shows the whole name of each section on hover, as it can be cut', async () => {
    const element = await open();

    const labels = Array.from(element.querySelectorAll('.section-title__label'));
    expect(labels).toHaveLength(9);
    expect(labels.map((label) => label.getAttribute('title'))).toEqual(labels.map(text));
  });

  it('shows that there is no data in the trend charts of an analysis without trends', async () => {
    const element = await open({ ...SUMMARY, trends: [] });

    expect(charts(element).map((chart) => [chart.title, chart.noData])).toEqual([
      ['Number of lines', false],
      ['Authors', true],
      ['Commits', true],
      ['Change dynamics', true],
      ['Code churn', true],
    ]);
  });

  it('ends with a button that goes back to the top and moves the focus to the repository link', async () => {
    const element = await open();
    vi.stubGlobal('scrollTo', vi.fn());
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: false })),
    );
    const backToTop = element.querySelector<HTMLButtonElement>(
      '.repository-details-footer button',
    )!;

    backToTop.click();

    expect(text(backToTop)).toBe('Back to top');
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
    expect(document.activeElement).toBe(element.querySelector('.analysis-section__platform'));
    vi.unstubAllGlobals();
  });
});
