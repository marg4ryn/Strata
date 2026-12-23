import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { getTranslocoModule } from '@app/core/transloco';
import type { FileLink, FileMetrics } from '../../utils/file-metrics/file-metrics.utils';

function link(path: string, queryParams: Record<string, string> = {}): FileLink {
  return { path, pageKey: 'analysisResults.navbar.hotspots', queryParams };
}
import { FileMetricsComponent } from './file-metrics.component';

function fileMetrics(overrides: Partial<FileMetrics> = {}): FileMetrics {
  return {
    directory: 'src/app/',
    type: 'TypeScript',
    size: '2 KB',
    highlights: [
      {
        labelKey: 'analysisResults.codeCity.explorer.highlights.hotspot',
        color: '#bf1b1b',
        link: link('code-city/hotspots'),
      },
      {
        labelKey: 'analysisResults.codeStability.young',
        color: '#1e90ff',
        link: link('code-city/code-stability', { category: 'young' }),
      },
    ],
    links: {
      type: link('code-city/file-types', { type: 'TypeScript' }),
      commits: link('recent-changes', { path: 'src/app/main.ts' }),
      codeAge: link('code-city/code-age'),
      hotspot: link('code-city/hotspots'),
      knowledgeLoss: link('code-city/abandoned-code'),
    },
    lines: {
      total: 1200,
      parts: [
        { kind: 'code', lines: 900, share: 0.75 },
        { kind: 'comment', lines: 300, share: 0.25 },
      ],
    },
    activity: {
      firstCommit: '2024-04-01',
      lastCommit: '2024-10-01',
      timeline: { start: Date.UTC(2024, 0, 1), end: Date.UTC(2025, 0, 1), from: 0.25, to: 0.75 },
      totalCommits: 12,
      commitsLastYear: 5,
      commitsLastMonth: 1,
      codeAge: { days: 30, category: 'young', color: '#1e90ff', olderThan: 42 },
      hotspot: { value: 64.25, above: 90, scale: { position: 0.9, reference: 0.85 } },
    },
    ownership: {
      owners: [
        {
          name: 'Anna',
          othersCount: 0,
          percentage: 100,
          color: '#00a8ff',
          inactive: false,
          link: link('developers', { developer: 'Anna' }),
        },
      ],
      anyInactive: false,
      authors: 3,
      activeAuthors: 2,
      knowledgeLoss: 25,
    },
    quality: {
      issues: [
        { kind: 'bugs', count: 0, severity: 'none' },
        { kind: 'vulnerabilities', count: 1, severity: 'danger' },
        { kind: 'codeSmells', count: 4, severity: 'warning' },
      ],
      complexity: 18,
      complexityPer100Lines: { value: 2, repository: 4, scale: { position: 0.25, reference: 0.5 } },
      duplicatedLinesDensity: { value: 6, repository: 3, scale: { position: 1, reference: 0.5 } },
    },
    ...overrides,
  };
}

describe('FileMetricsComponent', () => {
  let fixture: ComponentFixture<FileMetricsComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
      providers: [provideRouter([])],
    });
  });

  function render(metrics = fileMetrics()): HTMLElement {
    fixture = TestBed.createComponent(FileMetricsComponent);
    fixture.componentRef.setInput('metrics', metrics);
    fixture.componentRef.setInput('analysisId', 'analysis-1');
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  /** The text of an element, its parts apart, as they are laid out apart. */
  function text(element: Element | null): string | null {
    if (element === null) return null;
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const parts: string[] = [];
    while (walker.nextNode()) parts.push(walker.currentNode.textContent!);
    return parts.join(' ').replace(/\s+/g, ' ').trim();
  }

  function texts(selector: string): string[] {
    return Array.from(fixture.nativeElement.querySelectorAll(selector), (e: Element) => text(e)!);
  }

  /** A metric by its label. */
  function metric(label: string): HTMLElement {
    const found = Array.from<HTMLElement>(
      fixture.nativeElement.querySelectorAll('.file-metrics__metric'),
    ).find((candidate) => text(candidate.querySelector('.file-metrics__metric-label')) === label);
    if (!found) throw new Error(`No "${label}" metric`);
    return found;
  }

  /** The meters, by what they measure. */
  function meters(): string[] {
    return Array.from(
      fixture.nativeElement.querySelectorAll('[role="meter"]') as NodeListOf<HTMLElement>,
      (meter) => meter.getAttribute('aria-label')!,
    );
  }

  it('groups the metrics by what they tell', () => {
    render();

    expect(texts('h4')).toEqual(['Size', 'Activity', 'Developers', 'Code quality']);
  });

  it('shows the folder of the file', () => {
    expect(text(render().querySelector('.file-metrics__directory'))).toBe('src/app/');
    expect(
      render(fileMetrics({ directory: '' })).querySelector('.file-metrics__directory'),
    ).toBeNull();
  });

  it('sums the file up', () => {
    render();

    expect(texts('.file-metrics__highlight')).toEqual(['Hotspot', 'Young']);
  });

  /** The address of the link with the given text. */
  function href(linkText: string): string | null {
    const link = Array.from<HTMLAnchorElement>(fixture.nativeElement.querySelectorAll('a')).find(
      (candidate) => text(candidate) === linkText,
    );
    if (!link) throw new Error(`No "${linkText}" link`);
    return link.getAttribute('href');
  }

  it('links the summary, the type, the metrics and the owners to their screens', () => {
    render();

    expect(href('Young')).toBe('/analysis/analysis-1/code-city/code-stability?category=young');
    expect(href('TypeScript')).toBe('/analysis/analysis-1/code-city/file-types?type=TypeScript');
    expect(href('Commits')).toBe('/analysis/analysis-1/recent-changes?path=src%2Fapp%2Fmain.ts');
    expect(href('Code age (days)')).toBe('/analysis/analysis-1/code-city/code-age');
    expect(href('Knowledge loss')).toBe('/analysis/analysis-1/code-city/abandoned-code');
    expect(href('Anna')).toBe('/analysis/analysis-1/developers?developer=Anna');
  });

  it('names the screen a link leads to', () => {
    render();

    const hotspot = fixture.nativeElement.querySelector('.file-metrics__highlight');
    expect(hotspot.getAttribute('title')).toBe('Show on the “Hotspots” screen');
  });

  it('shows the type without a link when it has no screen', () => {
    render(fileMetrics({ links: { ...fileMetrics().links, type: null } }));

    expect(fixture.nativeElement.querySelector('.file-metrics__facts a')).toBeNull();
    expect(texts('.file-metrics__facts > div')).toContain('Type TypeScript');
  });

  describe('size', () => {
    it('splits the lines into a bar, with a legend', () => {
      const page = render();
      const parts = page.querySelectorAll<HTMLElement>('.file-metrics__lines-bar span');

      expect(parts[0].style.flexGrow).toBe('0.75');
      expect(parts[0].classList).toContain('file-metrics__lines-part--code');
      expect(texts('.file-metrics__lines-entry')).toEqual(['Code 900', 'Comments 300']);
    });

    it('gives the total of lines, the size and the type of the file', () => {
      render();

      expect(texts('.file-metrics__section:first-of-type .file-metrics__facts > div')).toEqual([
        'Lines 1,200',
        'Size 2 KB',
        'Type TypeScript',
      ]);
    });

    it('gives the total of lines without a bar when their kinds were not counted', () => {
      render(fileMetrics({ lines: { total: 50, parts: [] } }));

      expect(fixture.nativeElement.querySelector('.file-metrics__lines-bar')).toBeNull();
      expect(fixture.nativeElement.querySelector('.file-metrics__lines-legend')).toBeNull();
      expect(texts('.file-metrics__section:first-of-type .file-metrics__facts > div')).toEqual([
        'Lines 50',
        'Size 2 KB',
        'Type TypeScript',
      ]);
    });

    it('shows only the size when the lines were not counted', () => {
      render(fileMetrics({ lines: null, type: null }));

      expect(fixture.nativeElement.querySelector('.file-metrics__lines-bar')).toBeNull();
      expect(texts('.file-metrics__section:first-of-type .file-metrics__facts > div')).toEqual([
        'Size 2 KB',
      ]);
    });
  });

  describe('activity', () => {
    it('places the history of the file in the analysed period', () => {
      const page = render();
      const history = page.querySelector<HTMLElement>('.file-metrics__timeline-history')!;

      expect(history.style.left).toBe('25%');
      expect(history.style.width).toBe('50%');
      expect(texts('.file-metrics__timeline .file-metrics__scale-labels span')).toEqual([
        'Jan 1, 2024',
        'Jan 1, 2025',
      ]);
    });

    it('leaves the timeline out without the analysed period', () => {
      const activity = { ...fileMetrics().activity, timeline: null };

      expect(render(fileMetrics({ activity })).querySelector('.file-metrics__timeline')).toBeNull();
    });

    it('counts the commits', () => {
      render();

      expect(texts('.file-metrics__tiles')[0]).toBe('Total 12 Last year 5 Last month 1');
    });

    it('leaves out the total of commits when it is not known', () => {
      const activity = { ...fileMetrics().activity, totalCommits: null };
      render(fileMetrics({ activity }));

      expect(texts('.file-metrics__tiles')[0]).toBe('Last year 5 Last month 1');
    });

    it('compares the age of the code with the other files', () => {
      render();
      const age = metric('Code age (days)');

      expect(text(age.querySelector('.file-metrics__metric-value'))).toBe('30');
      const meter = age.querySelector('[role="meter"]')!;
      // The scale runs from long ago to recently.
      expect(meter.getAttribute('aria-valuenow')).toBe('58');
      expect(meter.getAttribute('aria-valuetext')).toBe('Changed longer ago than 42% of files');
      expect(text(age.querySelector('.metric-scale__labels'))).toBe('Long ago Recently');
      expect(age.querySelector('.metric-scale__track--age')).not.toBeNull();
    });

    it('shows the age of the code alone when the other files are unknown', () => {
      const activity = fileMetrics().activity;
      render(
        fileMetrics({
          activity: { ...activity, codeAge: { ...activity.codeAge, olderThan: null } },
        }),
      );

      expect(metric('Code age (days)').querySelector('[role="meter"]')).toBeNull();
    });

    it('places the file among the hotspots, with their threshold', () => {
      render();
      const hotspot = metric('Hotspot risk');

      expect(text(hotspot.querySelector('.file-metrics__metric-value'))).toBe('64%');
      expect(hotspot.querySelector('[role="meter"]')!.getAttribute('aria-valuetext')).toBe(
        'Higher than 90% of files',
      );
      expect(hotspot.querySelector('.metric-scale__reference')!.getAttribute('title')).toBe(
        'Hotspot threshold',
      );
      expect(hotspot.querySelector('.metric-scale__track--risk')).not.toBeNull();
      expect(hotspot.querySelector<HTMLElement>('.metric-scale__reference')!.style.left).toBe(
        '85%',
      );
    });

    it('leaves the hotspot risk out for a file the hotspots do not list', () => {
      render(fileMetrics({ activity: { ...fileMetrics().activity, hotspot: null } }));

      expect(meters()).not.toContain('Hotspot risk');
    });
  });

  describe('ownership', () => {
    it('shows who owns the file', () => {
      render();

      expect(texts('.ownership-figure__name')).toEqual(['Anna']);
    });

    it('gives the active authors among all of them', () => {
      render();

      expect(text(metric('Active authors').querySelector('.file-metrics__metric-value'))).toBe(
        '2 / 3',
      );
    });

    it('gives only the authors when it is not known who is active', () => {
      const ownership = { ...fileMetrics().ownership!, activeAuthors: null };
      render(fileMetrics({ ownership }));

      expect(text(metric('Active authors').querySelector('.file-metrics__metric-value'))).toBe('3');
    });

    it('places the loss of knowledge on a scale of risk', () => {
      render();
      const loss = metric('Knowledge loss');

      expect(text(loss.querySelector('.file-metrics__metric-value'))).toBe('25%');
      expect(loss.querySelector('[role="meter"]')!.getAttribute('aria-valuenow')).toBe('25');
      expect(text(loss.querySelector('.metric-scale__labels'))).toBe('0% 100%');
    });

    it('is left out without the history of the file', () => {
      render(fileMetrics({ ownership: null }));

      expect(texts('h4')).not.toContain('Developers');
      expect(fixture.nativeElement.querySelector('app-ownership-figure')).toBeNull();
    });
  });

  describe('quality', () => {
    it('tells the issues found apart from the ones that were not', () => {
      render();
      const tiles = Array.from<HTMLElement>(
        fixture.nativeElement.querySelectorAll(
          '.file-metrics__section:last-child .file-metrics__tile',
        ),
      );

      expect(tiles.map((tile) => text(tile))).toEqual([
        'Bugs 0',
        'Vulnerabilities 1',
        'Code smells 4',
      ]);
      expect(tiles.map((tile) => tile.className.match(/file-metrics__tile--(\w+)/)![1])).toEqual([
        'none',
        'danger',
        'warning',
      ]);
    });

    it('compares the complexity and the duplication with the repository', () => {
      render();

      const reference = (label: string) =>
        metric(label).querySelector('.metric-scale__reference')!.getAttribute('title');
      expect(reference('Complexity per 100 lines')).toBe('Repository average: 4');
      expect(reference('Duplicated lines density')).toBe('Repository average: 3%');
      // The scales run from 0 to twice the repository average.
      const ends = (label: string) => text(metric(label).querySelector('.metric-scale__labels'));
      expect(ends('Complexity per 100 lines')).toBe('0 8+');
      expect(ends('Duplicated lines density')).toBe('0% 6%+');
      expect(meters()).toEqual(
        expect.arrayContaining(['Complexity per 100 lines', 'Duplicated lines density']),
      );
    });

    it('shows the complexity per 100 lines', () => {
      render();
      const complexity = metric('Complexity per 100 lines');

      expect(text(complexity.querySelector('.file-metrics__metric-value'))).toBe('2');
    });

    it('shows the values alone when the repository has nothing to compare with', () => {
      const quality = {
        ...fileMetrics().quality!,
        complexityPer100Lines: { value: 2, repository: null, scale: null },
        duplicatedLinesDensity: { value: 6, repository: null, scale: null },
      };
      render(fileMetrics({ quality }));

      expect(
        text(metric('Complexity per 100 lines').querySelector('.file-metrics__metric-value')),
      ).toBe('2');
      expect(meters()).not.toContain('Complexity per 100 lines');
      expect(meters()).not.toContain('Duplicated lines density');
    });

    it('shows the complexity alone for a file without lines of code', () => {
      render(fileMetrics({ quality: { ...fileMetrics().quality!, complexityPer100Lines: null } }));

      expect(text(metric('Complexity').querySelector('.file-metrics__metric-value'))).toBe('18');
      expect(meters()).not.toContain('Complexity');
    });

    it('is left out without a static analysis', () => {
      render(fileMetrics({ quality: null }));

      expect(texts('h4')).not.toContain('Code quality');
    });
  });
});
