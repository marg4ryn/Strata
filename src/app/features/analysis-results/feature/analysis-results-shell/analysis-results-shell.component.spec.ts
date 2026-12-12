import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { OverlayContainer } from '@angular/cdk/overlay';

import { getTranslocoModule } from '@app/core/transloco';
import { AnalysisResultsFacade } from '../../analysis-results.facade';
import type { RepositorySummary } from '../../models/repository-summary.model';
import { AnalysisResultsShellComponent } from './analysis-results-shell.component';

const SUMMARY = {
  details: {
    info: {
      repositoryName: 'repository',
      repositoryOwner: 'example',
      analysisRangeStartDate: '2026-01-01',
      analysisRangeEndDate: '2026-01-31',
    },
  },
} as RepositorySummary;

@Component({ template: 'Summary page' })
class SummaryPageComponent {}

/** The shell is shown on the analysis route, like in the app. The facade is faked. */
describe('AnalysisResultsShellComponent', () => {
  let harness: RouterTestingHarness;
  let getRepositorySummary: ReturnType<typeof vi.fn<(id: string) => Promise<RepositorySummary>>>;

  beforeEach(() => {
    getRepositorySummary = vi.fn(async () => SUMMARY);

    TestBed.configureTestingModule({
      imports: [AnalysisResultsShellComponent, getTranslocoModule()],
      providers: [
        provideRouter(
          [
            {
              path: 'analysis/:id',
              children: [
                {
                  path: '',
                  component: AnalysisResultsShellComponent,
                  children: [{ path: 'summary', component: SummaryPageComponent }],
                },
              ],
            },
          ],
          withComponentInputBinding(),
        ),
        { provide: AnalysisResultsFacade, useValue: { getRepositorySummary } },
      ],
    });
  });

  async function open(): Promise<HTMLElement> {
    harness = await RouterTestingHarness.create('/analysis/a/summary');
    return harness.routeNativeElement!;
  }

  function text(element: Element | null): string {
    return element!.textContent!.replace(/\s+/g, ' ').trim();
  }

  function metaBar(): string {
    harness.detectChanges();
    return text(harness.routeNativeElement!.querySelector('app-meta-bar'));
  }

  it('shows the repository and the analysed range of the analysis in the URL', async () => {
    await open();

    await vi.waitFor(() => expect(metaBar()).toBe('example/repository, 1/1/26 – 1/31/26'));
    expect(getRepositorySummary).toHaveBeenCalledWith('a');
  });

  it('shows no repository while the summary loads', async () => {
    getRepositorySummary.mockReturnValue(new Promise(() => undefined));
    await open();

    expect(metaBar()).toBe('');
  });

  it('shows no repository when the summary cannot be loaded', async () => {
    getRepositorySummary.mockRejectedValue(new Error('offline'));
    await open();
    await harness.fixture.whenStable();

    expect(metaBar()).toBe('');
  });

  it('shows the page of the route below the navigation', async () => {
    const element = await open();

    expect(text(element.querySelector('.content'))).toBe('Summary page');
  });

  it('links each navigation group to its pages of the analysis', async () => {
    const element = await open();
    const overlay = TestBed.inject(OverlayContainer).getContainerElement();

    const menus = Array.from(
      element.querySelectorAll<HTMLButtonElement>('.navbar__group-toggle'),
      (button) => {
        button.click();
        harness.detectChanges();
        const links = Array.from(overlay.querySelectorAll('a'), (link) => [
          text(link),
          link.getAttribute('href'),
        ]);
        button.click();
        harness.detectChanges();
        return [text(button), links];
      },
    );

    expect(menus).toEqual([
      ['Introduction', [['Overview', '/analysis/a/overview']]],
      [
        'Repository',
        [
          ['Summary', '/analysis/a/summary'],
          ['Recent changes', '/analysis/a/recent-changes'],
          ['Code age', '/analysis/a/code-city/code-age'],
          ['File types', '/analysis/a/code-city/file-types'],
        ],
      ],
      [
        'Code health',
        [
          ['Hotspots', '/analysis/a/code-city/hotspots'],
          ['Change coupling', '/analysis/a/code-city/change-coupling'],
          ['Code stability', '/analysis/a/code-city/code-stability'],
          ['Ownership risks', '/analysis/a/code-city/knowledge-risks'],
          ['Abandoned code', '/analysis/a/code-city/abandoned-code'],
        ],
      ],
      [
        'Developers',
        [
          ['Developer list', '/analysis/a/developers'],
          ['Developer relationships', '/analysis/a/developer-relationships'],
          ['Code owners', '/analysis/a/code-city/lead-authors'],
        ],
      ],
    ]);
  });
});
