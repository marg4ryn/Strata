import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { BreakpointObserver } from '@angular/cdk/layout';
import { OverlayContainer } from '@angular/cdk/overlay';
import type { BreakpointState } from '@angular/cdk/layout';
import { By } from '@angular/platform-browser';
import { BehaviorSubject, map } from 'rxjs';

import { getTranslocoModule } from '@app/core/transloco';
import { DropdownComponent } from '@app/shared/ui';
import { AnalysisResultsFacade } from '../../../analysis-results.facade';
import type { Commit, CommitDetails, CommitPageRequest, Page } from '../../../models/commits.model';
import type { RepositorySummary } from '../../../models/repository-summary.model';
import { RecentChangesComponent } from './recent-changes.component';

/** An instant at a local time, so the commit falls on that day in every time zone. */
function at(year: number, month: number, day: number, hours: number): string {
  return new Date(year, month - 1, day, hours).toISOString();
}

function commit(hash: string, overrides: Partial<Commit> = {}): Commit {
  return {
    hash: `${hash}-full`,
    shortHash: hash,
    date: at(2024, 3, 5, 10),
    author: 'Ada',
    message: `Message ${hash}`,
    hasDescription: false,
    merge: false,
    filesChanged: 2,
    linesAdded: 10,
    linesDeleted: 3,
    url: null,
    ...overrides,
  };
}

const COMMITS: Commit[] = [
  commit('c1', { date: at(2024, 3, 5, 16), message: 'Add the login form' }),
  commit('c2', { date: at(2024, 3, 5, 9), author: 'Grace', merge: true }),
  commit('c3', { date: at(2024, 3, 4, 12), hasDescription: true }),
];

function page(content: Commit[], number = 0, last = true, totalElements = content.length) {
  return { content, number, last, totalElements } satisfies Page<Commit>;
}

function details(hash: string, overrides: Partial<CommitDetails> = {}): CommitDetails {
  return {
    ...commit(hash),
    description: null,
    files: [
      {
        path: 'src/app/login.ts',
        linesAdded: 10,
        linesDeleted: 3,
        binary: false,
      },
    ],
    ...overrides,
  };
}

const SUMMARY = {
  details: {
    info: { analysisRangeStartDate: '2024-01-01', analysisRangeEndDate: '2024-03-31' },
  },
  authors: [{ name: 'Grace' }, { name: 'Ada' }],
} as RepositorySummary;

/**
 * The page is rendered with its real list, filters and commit details, behind the router so the
 * selected commit is read from the address. The facade and the screen width are faked.
 */
describe('RecentChangesComponent', () => {
  let harness: RouterTestingHarness;
  let narrowScreen: BehaviorSubject<boolean>;
  let getCommits: ReturnType<
    typeof vi.fn<(id: string, request: CommitPageRequest) => Promise<Page<Commit>>>
  >;
  let getCommitDetails: ReturnType<
    typeof vi.fn<(id: string, hash: string) => Promise<CommitDetails>>
  >;

  beforeEach(() => {
    narrowScreen = new BehaviorSubject(false);
    getCommits = vi.fn(async () => page(COMMITS));
    getCommitDetails = vi.fn(async (_id: string, hash: string) => details(hash));

    TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
      providers: [
        provideRouter(
          [{ path: 'analysis/:id/recent-changes', component: RecentChangesComponent }],
          withComponentInputBinding(),
        ),
        {
          provide: AnalysisResultsFacade,
          useValue: {
            getCommits,
            getCommitDetails,
            getRepositorySummary: vi.fn(async () => SUMMARY),
          },
        },
        {
          provide: BreakpointObserver,
          useValue: {
            observe: () =>
              narrowScreen.pipe(map((matches): BreakpointState => ({ matches, breakpoints: {} }))),
          },
        },
      ],
    });
  });

  afterEach(() => {
    harness?.fixture.destroy();
  });

  async function open(url = '/analysis/analysis-1/recent-changes'): Promise<void> {
    harness = await RouterTestingHarness.create(url);
    await settle();
  }

  async function settle(): Promise<void> {
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  function element(): HTMLElement {
    return harness.fixture.nativeElement;
  }

  function text(node: Element | null): string {
    return node?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  }

  function all(selector: string): string[] {
    return Array.from(element().querySelectorAll(selector), text);
  }

  /** Each day of the list with the messages of its commits. */
  function shownDays(): [string, string[]][] {
    return Array.from(element().querySelectorAll('.day'), (day) => [
      text(day.querySelector('.day__title')),
      Array.from(day.querySelectorAll('.commit__message-text'), text),
    ]);
  }

  function commitButton(message: string): HTMLButtonElement {
    return Array.from(element().querySelectorAll<HTMLButtonElement>('.commit')).find(
      (button) => text(button.querySelector('.commit__message-text')) === message,
    )!;
  }

  function input(name: string): HTMLInputElement {
    return element().querySelector<HTMLInputElement>(`.filters input[name="${name}"]`)!;
  }

  function lastRequest(): CommitPageRequest {
    return getCommits.mock.lastCall![1];
  }

  async function click(target: HTMLElement | null): Promise<void> {
    target!.click();
    await settle();
  }

  function moreButton(): HTMLButtonElement {
    return element().querySelector<HTMLButtonElement>('.recent-changes__more button')!;
  }

  /** A promise to settle by hand, for what is still loading. */
  function deferred<T>() {
    let resolve!: (value: T) => void;
    let reject!: (reason: unknown) => void;
    const promise = new Promise<T>((res, rej) => {
      resolve = res;
      reject = rej;
    });
    return { promise, resolve, reject };
  }

  it('lists the newest commits by day, with their author, time, files and lines', async () => {
    await open();

    expect(getCommits).toHaveBeenCalledExactlyOnceWith('analysis-1', {
      page: 0,
      size: 50,
      query: undefined,
      author: undefined,
      path: undefined,
      from: undefined,
      to: undefined,
      merges: undefined,
    });
    expect(text(element().querySelector('.recent-changes__count'))).toBe('Commits shown: 3 of 3');
    expect(shownDays()).toEqual([
      ['Tuesday, March 5, 2024', ['Add the login form', 'Message c2']],
      ['Monday, March 4, 2024', ['Message c3']],
    ]);

    const first = commitButton('Add the login form');
    expect(text(first.querySelector('.commit__meta'))).toBe('Ada·4:00 PM·c1');
    expect(text(first.querySelector('.commit__files'))).toBe('Files: 2');
    expect(text(first.querySelector('.visually-hidden'))).toBe('Lines added: 10, lines deleted: 3');
  });

  it('marks merges and commits with a longer description', async () => {
    await open();

    expect(
      commitButton('Message c2').querySelector<HTMLElement>('.commit__badge')!.title,
    ).toContain('joins work');
    expect(commitButton('Message c3').querySelector('.commit__more')).not.toBeNull();
    expect(commitButton('Add the login form').querySelector('.commit__badge')).toBeNull();
    expect(commitButton('Add the login form').querySelector('.commit__more')).toBeNull();
  });

  it('asks to select a commit until one is selected', async () => {
    await open();

    expect(text(element().querySelector('.recent-changes__placeholder'))).toBe(
      'Select a commit to see what it changed.',
    );
    expect(getCommitDetails).not.toHaveBeenCalled();
  });

  it('shows what the selected commit changed and keeps it in the address', async () => {
    await open();

    await click(commitButton('Add the login form'));

    expect(TestBed.inject(Router).url).toBe('/analysis/analysis-1/recent-changes?commit=c1-full');
    expect(getCommitDetails).toHaveBeenCalledExactlyOnceWith('analysis-1', 'c1-full');
    expect(commitButton('Add the login form').getAttribute('aria-current')).toBe('true');
    expect(text(element().querySelector('.commit-details__message'))).toBe('Message c1-full');
    expect(all('.commit-details__file-path')).toEqual(['src/app/login.ts']);
  });

  it('clears the selection when the selected commit is clicked again', async () => {
    await open('/analysis/analysis-1/recent-changes?commit=c1-full');

    await click(commitButton('Add the login form'));

    expect(TestBed.inject(Router).url).toBe('/analysis/analysis-1/recent-changes');
    expect(commitButton('Add the login form').getAttribute('aria-current')).toBeNull();
    expect(element().querySelector('.commit-details')).toBeNull();
    expect(element().querySelector('.recent-changes__placeholder')).not.toBeNull();
  });

  it('shows only the commits of the author given in the address', async () => {
    await open('/analysis/analysis-1/recent-changes?author=Grace');

    expect(getCommits).toHaveBeenCalledExactlyOnceWith(
      'analysis-1',
      expect.objectContaining({ author: 'Grace', page: 0 }),
    );
    expect(text(element().querySelector('.filters__dropdown'))).toBe('Grace');
  });

  it('shows only the commits of the file given in the address, with the file in its field', async () => {
    await open('/analysis/analysis-1/recent-changes?path=src/app/login.ts');

    expect(getCommits).toHaveBeenCalledExactlyOnceWith(
      'analysis-1',
      expect.objectContaining({ path: 'src/app/login.ts', page: 0 }),
    );
    expect(input('path').value).toBe('src/app/login.ts');
  });

  it('opens the commit given in the address', async () => {
    await open('/analysis/analysis-1/recent-changes?commit=abc');

    expect(getCommitDetails).toHaveBeenCalledExactlyOnceWith('analysis-1', 'abc');
    expect(element().querySelector('app-commit-details')).not.toBeNull();
  });

  it('says so when the commit in the address is not part of the analysis', async () => {
    getCommitDetails.mockRejectedValue(new HttpErrorResponse({ status: 404 }));

    await open('/analysis/analysis-1/recent-changes?commit=missing');

    expect(text(element().querySelector('.recent-changes__placeholder'))).toBe(
      'This commit is not part of the analysis.',
    );
  });

  it('searches the descriptions once the user stops typing', async () => {
    await open();
    const query = input('query');

    query.value = 'log';
    query.dispatchEvent(new Event('input'));
    query.value = 'login ';
    query.dispatchEvent(new Event('input'));

    await vi.waitFor(() => expect(getCommits).toHaveBeenCalledTimes(2));
    expect(lastRequest()).toMatchObject({ query: 'login', page: 0 });
  });

  it('clears a search field and its filter at once', async () => {
    await open();
    const path = input('path');
    path.value = 'src/app';
    path.dispatchEvent(new Event('input'));
    await vi.waitFor(() => expect(lastRequest()).toMatchObject({ path: 'src/app' }));
    await settle();

    await click(
      element().querySelector<HTMLElement>('button[aria-label="Clear the file or folder"]'),
    );

    expect(lastRequest()).toMatchObject({ path: undefined });
    expect(input('path').value).toBe('');
    expect(element().querySelector('button[aria-label="Clear the file or folder"]')).toBeNull();
  });

  it('can leave merges out', async () => {
    await open();

    await click(input('hideMerges'));

    expect(lastRequest()).toMatchObject({ merges: false });
  });

  it('explains what merges are next to the box that hides them', async () => {
    await open();
    const hint = element().querySelector<HTMLElement>('.filters__footer .info-button')!;

    hint.dispatchEvent(new FocusEvent('focus'));
    await settle();

    const overlay = TestBed.inject(OverlayContainer).getContainerElement();
    expect(text(overlay.querySelector('[role="tooltip"]'))).toMatch(
      /^A merge joins work done separately/,
    );
  });

  it('limits the dates to the analysed range and filters by them', async () => {
    await open();
    const from = input('from');

    expect([from.min, from.max]).toEqual(['2024-01-01', '2024-03-31']);

    from.value = '2024-03-01';
    from.dispatchEvent(new Event('change'));
    await settle();

    expect(lastRequest()).toMatchObject({ from: '2024-03-01' });
    expect(input('to').min).toBe('2024-03-01');
  });

  it('shows the commits of an author or a file picked in the commit details', async () => {
    await open('/analysis/analysis-1/recent-changes?commit=c1-full');

    await click(element().querySelector<HTMLElement>('.commit-details__link'));
    expect(lastRequest()).toMatchObject({ author: 'Ada' });

    await click(element().querySelector<HTMLElement>('.commit-details__file-path'));
    expect(lastRequest()).toMatchObject({ author: 'Ada', path: 'src/app/login.ts' });
    expect(input('path').value).toBe('src/app/login.ts');
  });

  it('offers to clear the filters only while any is set', async () => {
    await open();
    expect(element().querySelector('.recent-changes__clear')).toBeNull();
    getCommits.mockResolvedValue(page([]));

    await click(input('hideMerges'));

    expect(text(element().querySelector('.recent-changes__empty p'))).toBe(
      'No commits match these filters.',
    );

    getCommits.mockResolvedValue(page(COMMITS));
    await click(element().querySelector<HTMLElement>('.recent-changes__clear'));

    expect(lastRequest()).toMatchObject({ merges: undefined });
    expect(input('hideMerges').checked).toBe(false);
    expect(shownDays()).toHaveLength(2);
    expect(element().querySelector('.recent-changes__clear')).toBeNull();
  });

  it('says there is nothing to show when the analysis has no commits', async () => {
    getCommits.mockResolvedValue(page([]));

    await open();

    expect(text(element().querySelector('.recent-changes__empty'))).toBe('No data to display');
  });

  it('loads the next page on request, until the last one', async () => {
    getCommits.mockResolvedValueOnce(page(COMMITS.slice(0, 2), 0, false, 3));
    getCommits.mockResolvedValueOnce(page(COMMITS.slice(2), 1, true, 3));
    await open();
    expect(text(element().querySelector('.recent-changes__count'))).toBe('Commits shown: 2 of 3');

    await click(element().querySelector<HTMLElement>('.recent-changes__more button'));

    expect(lastRequest()).toMatchObject({ page: 1, size: 50 });
    expect(text(element().querySelector('.recent-changes__count'))).toBe('Commits shown: 3 of 3');
    expect(shownDays().flatMap(([, messages]) => messages)).toEqual([
      'Add the login form',
      'Message c2',
      'Message c3',
    ]);
    expect(element().querySelector('.recent-changes__more')).toBeNull();
  });

  it('offers to try again when the next page fails to load', async () => {
    getCommits.mockResolvedValueOnce(page(COMMITS.slice(0, 2), 0, false, 3));
    getCommits.mockRejectedValueOnce(new Error('offline'));
    await open();

    await click(element().querySelector<HTMLElement>('.recent-changes__more button'));

    expect(text(element().querySelector('.recent-changes__more-error'))).toBe(
      'Could not load more commits.',
    );
    expect(shownDays().flatMap(([, messages]) => messages)).toHaveLength(2);
  });

  it('asks for the next page once while it loads, saying it is loading', async () => {
    getCommits.mockResolvedValueOnce(page(COMMITS.slice(0, 2), 0, false, 3));
    const next = deferred<Page<Commit>>();
    getCommits.mockReturnValueOnce(next.promise);
    await open();

    moreButton().click();
    moreButton().click();
    harness.detectChanges();

    expect(getCommits).toHaveBeenCalledTimes(2);
    expect(text(moreButton())).toBe('Loading…');
    expect(moreButton().disabled).toBe(true);

    next.resolve(page(COMMITS.slice(2), 1, true, 3));
    await settle();
    expect(text(element().querySelector('.recent-changes__count'))).toBe('Commits shown: 3 of 3');
  });

  it('drops a next page that arrives after the filters changed', async () => {
    getCommits.mockResolvedValueOnce(page(COMMITS.slice(0, 2), 0, false, 3));
    const next = deferred<Page<Commit>>();
    getCommits.mockReturnValueOnce(next.promise);
    getCommits.mockResolvedValueOnce(page(COMMITS.slice(0, 1), 0, true, 1));
    await open();
    moreButton().click();

    await click(input('hideMerges'));
    next.resolve(page(COMMITS.slice(2), 1, true, 3));
    await settle();

    expect(shownDays().flatMap(([, messages]) => messages)).toEqual(['Add the login form']);
    expect(text(element().querySelector('.recent-changes__count'))).toBe('Commits shown: 1 of 1');
  });

  it('does not report a next page that fails after the filters changed', async () => {
    getCommits.mockResolvedValueOnce(page(COMMITS.slice(0, 2), 0, false, 3));
    const next = deferred<Page<Commit>>();
    getCommits.mockReturnValueOnce(next.promise);
    getCommits.mockResolvedValueOnce(page(COMMITS.slice(0, 1), 0, true, 1));
    await open();
    moreButton().click();

    await click(input('hideMerges'));
    next.reject(new Error('offline'));
    await settle();

    expect(element().querySelector('.recent-changes__more-error')).toBeNull();
    expect(element().querySelector('.recent-changes__more')).toBeNull();
  });

  it('names today and yesterday among the days', async () => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
    const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 12);
    getCommits.mockResolvedValue(
      page([
        commit('c1', { date: today.toISOString() }),
        commit('c2', { date: yesterday.toISOString() }),
        commit('c3', { date: at(2024, 3, 4, 12) }),
      ]),
    );

    await open();

    const titles = Array.from(element().querySelectorAll('.day__title'), (title) =>
      Array.from(title.querySelectorAll('span'), text),
    );
    expect(titles[0]).toEqual(['Today', expect.stringContaining(String(now.getFullYear()))]);
    expect(titles[1]).toEqual(['Yesterday', expect.stringMatching(/\d{4}$/)]);
    expect(titles[2]).toEqual(['Monday, March 4, 2024']);
  });

  it('clears the search of the messages at once', async () => {
    await open();
    const query = input('query');
    query.value = 'login';
    query.dispatchEvent(new Event('input'));
    await vi.waitFor(() => expect(lastRequest()).toMatchObject({ query: 'login' }));
    await settle();

    await click(element().querySelector<HTMLElement>('button[aria-label="Clear the search"]'));

    expect(lastRequest()).toMatchObject({ query: undefined });
    expect(input('query').value).toBe('');
  });

  it('keeps the page when the filters are submitted with Enter', async () => {
    await open();
    const submit = new Event('submit', { cancelable: true });

    element().querySelector('form.filters')!.dispatchEvent(submit);

    expect(submit.defaultPrevented).toBe(true);
  });

  it('shows the commits of the author picked in the filters', async () => {
    await open();
    const authors = harness.fixture.debugElement.query(By.directive(DropdownComponent))
      .componentInstance as DropdownComponent<string>;

    expect(authors.options().map((option) => option.label ?? option.labelKey)).toEqual([
      'analysisResults.recentChanges.filters.allAuthors',
      'Ada',
      'Grace',
    ]);

    authors.selectionChange.emit('Grace');
    await settle();

    expect(lastRequest()).toMatchObject({ author: 'Grace' });
  });

  it('filters by the end date and limits the start date to it', async () => {
    await open();
    const to = input('to');

    to.value = '2024-03-10';
    to.dispatchEvent(new Event('change'));
    await settle();

    expect(lastRequest()).toMatchObject({ to: '2024-03-10' });
    expect(input('from').max).toBe('2024-03-10');
  });

  it('shows a loader while a commit loads for long', async () => {
    const loading = deferred<CommitDetails>();
    getCommitDetails.mockReturnValue(loading.promise);
    await open();

    commitButton('Add the login form').click();
    // The loader appears only after a short delay, so that a quick load does not flash it.
    await vi.waitFor(() => {
      harness.detectChanges();
      expect(
        element().querySelector('.recent-changes__details-panel app-analysis-loading'),
      ).not.toBeNull();
    });

    loading.resolve(details('c1'));
    await vi.waitFor(() => {
      harness.detectChanges();
      expect(element().querySelector('app-commit-details')).not.toBeNull();
    });
    expect(element().querySelector('app-analysis-loading')).toBeNull();
  });

  it('offers to load a commit again when it fails', async () => {
    getCommitDetails.mockRejectedValueOnce(new HttpErrorResponse({ status: 500 }));
    await open('/analysis/analysis-1/recent-changes?commit=c1-full');
    expect(element().querySelector('app-commit-details')).toBeNull();

    await click(element().querySelector<HTMLElement>('.analysis-error__retry'));

    expect(getCommitDetails).toHaveBeenCalledTimes(2);
    expect(element().querySelector('app-commit-details')).not.toBeNull();
  });

  it('always shows the filters on a wide screen', async () => {
    await open();

    expect(element().querySelector('form.filters')).not.toBeNull();
    expect(element().querySelector('.recent-changes__filters-toggle')).toBeNull();
  });

  describe('on narrow screens', () => {
    beforeEach(() => narrowScreen.next(true));

    function filtersToggle(): HTMLButtonElement {
      return element().querySelector<HTMLButtonElement>('.recent-changes__filters-toggle')!;
    }

    it('hides the filters until they are asked for, so the commits fit', async () => {
      await open();
      expect(element().querySelector('form.filters')).toBeNull();
      expect(text(filtersToggle())).toBe('Filters');
      expect(filtersToggle().getAttribute('aria-expanded')).toBe('false');
      expect(filtersToggle().hasAttribute('aria-controls')).toBe(false);
      expect(shownDays()).toHaveLength(2);

      await click(filtersToggle());
      const form = element().querySelector('form.filters')!;
      expect(form).not.toBeNull();
      expect(filtersToggle().getAttribute('aria-expanded')).toBe('true');
      expect(filtersToggle().getAttribute('aria-controls')).toBe(form.id);

      await click(filtersToggle());
      expect(element().querySelector('form.filters')).toBeNull();
    });

    it('counts the filters set while they are hidden', async () => {
      await open('/analysis/analysis-1/recent-changes?author=Ada&path=src');

      expect(text(filtersToggle())).toBe('Filters (2)');
    });

    it('keeps what was typed when the filters are hidden and opened again', async () => {
      await open();
      await click(filtersToggle());
      const query = input('query');
      query.value = 'login';
      query.dispatchEvent(new Event('input'));

      await click(filtersToggle());
      await click(filtersToggle());

      expect(input('query').value).toBe('login');
      await vi.waitFor(() => expect(lastRequest()).toMatchObject({ query: 'login' }));
    });

    it('shows the list or the selected commit, with a way back to the list', async () => {
      await open();
      expect(element().querySelector('app-commit-details')).toBeNull();

      await click(commitButton('Add the login form'));
      expect(element().querySelector('.recent-changes__list-panel')).toBeNull();
      expect(element().querySelector('app-commit-details')).not.toBeNull();

      await click(element().querySelector<HTMLElement>('.recent-changes__back'));
      expect(element().querySelector('.recent-changes__list-panel')).not.toBeNull();
      expect(element().querySelector('app-commit-details')).toBeNull();
    });

    it('goes back to the list when a filter is picked in the commit details', async () => {
      await open('/analysis/analysis-1/recent-changes?commit=c1-full');

      await click(element().querySelector<HTMLElement>('.commit-details__link'));

      expect(lastRequest()).toMatchObject({ author: 'Ada' });
      expect(element().querySelector('.recent-changes__list-panel')).not.toBeNull();
    });
  });
});
