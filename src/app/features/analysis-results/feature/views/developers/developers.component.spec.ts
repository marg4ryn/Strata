import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { BreakpointObserver } from '@angular/cdk/layout';
import type { BreakpointState } from '@angular/cdk/layout';
import { BehaviorSubject, map } from 'rxjs';
import type { Mock } from 'vitest';

import { getTranslocoModule } from '@app/core/transloco';
import { DropdownComponent } from '@app/shared/ui';
import { AnalysisResultsFacade } from '../../../analysis-results.facade';
import type { AuthorStatistics } from '../../../models/author-statistics.model';
import type { LeadAuthorsDetails } from '../../../models/lead-authors.model';
import type { RepositorySummary } from '../../../models/repository-summary.model';
import { DevelopersComponent } from './developers.component';

function developer(name: string, overrides: Partial<AuthorStatistics> = {}): AuthorStatistics {
  return {
    name,
    emails: [`${name.toLowerCase()}@example.com`],
    firstCommitDate: '2024-01-01',
    lastCommitDate: '2024-03-01',
    isActive: true,
    daysSinceLastCommit: 30,
    commits: 10,
    linesAdded: 100,
    linesDeleted: 10,
    existingFilesModified: 5,
    filesAsLeadAuthor: 2,
    ...overrides,
  };
}

const DEVELOPERS = [
  developer('Grace', { isActive: false, commits: 20, lastCommitDate: '2023-06-01' }),
  developer('Ada', { commits: 50, emails: ['countess@lovelace.uk'] }),
  developer('Linus', { commits: 30, lastCommitDate: '2024-03-20' }),
];

/** Ada leads two files and Linus one, so Ada takes the first color and Linus the second. */
const LEAD_AUTHORS: LeadAuthorsDetails[] = [
  { path: 'src/a.ts', leadAuthor: 'Ada' },
  { path: 'src/b.ts', leadAuthor: 'Ada' },
  { path: 'src/c.ts', leadAuthor: 'Linus' },
];

@Component({ template: '' })
class RecentChangesStubComponent {}

/**
 * The page is rendered with its real list, filters and profile, behind the router so the
 * selected developer is read from the address. The facade and the screen width are faked.
 */
describe('DevelopersComponent', () => {
  let harness: RouterTestingHarness;
  let narrowScreen: BehaviorSubject<boolean>;
  let getLeadAuthorsDetails: Mock<(id: string) => Promise<LeadAuthorsDetails[]>>;
  let authors: AuthorStatistics[];

  beforeEach(() => {
    authors = DEVELOPERS;
    narrowScreen = new BehaviorSubject(false);
    getLeadAuthorsDetails = vi.fn(async () => LEAD_AUTHORS);

    TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
      providers: [
        provideRouter(
          [
            { path: 'analysis/:id/developers', component: DevelopersComponent },
            { path: 'analysis/:id/recent-changes', component: RecentChangesStubComponent },
          ],
          withComponentInputBinding(),
        ),
        {
          provide: AnalysisResultsFacade,
          useValue: {
            getRepositorySummary: vi.fn(async () => ({ authors }) as unknown as RepositorySummary),
            getLeadAuthorsDetails: (id: string) => getLeadAuthorsDetails(id),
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

  async function open(url = '/analysis/analysis-1/developers'): Promise<void> {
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

  function names(): string[] {
    return Array.from(element().querySelectorAll('.developer__name-text'), text);
  }

  function row(name: string): HTMLButtonElement {
    return Array.from(element().querySelectorAll<HTMLButtonElement>('.developer')).find(
      (button) => text(button.querySelector('.developer__name-text')) === name,
    )!;
  }

  function dropdown(index: 0 | 1): DropdownComponent<unknown> {
    return harness.fixture.debugElement.queryAll(By.directive(DropdownComponent))[index]
      .componentInstance;
  }

  async function search(query: string): Promise<void> {
    const input = element().querySelector<HTMLInputElement>('.filters input[name="query"]')!;
    input.value = query;
    input.dispatchEvent(new Event('input'));
    await settle();
  }

  async function click(target: HTMLElement | null): Promise<void> {
    target!.click();
    await settle();
  }

  it('lists the developers with the most commits first', async () => {
    await open();

    expect(names()).toEqual(['Ada', 'Linus', 'Grace']);
    expect(text(element().querySelector('.developers__count'))).toBe('Developers shown: 3');

    const ada = row('Ada');
    expect(text(ada.querySelector('.developer__commits'))).toBe('50% of commits');
    expect(text(row('Grace').querySelector('.developer__commits'))).toBe('20% of commits');
    expect(row('Grace').querySelector<HTMLElement>('.developer__badge')!.title).toContain(
      'made no commit',
    );
    expect(ada.querySelector('.developer__badge')).toBeNull();
  });

  it('marks every developer with their color from the lead authors', async () => {
    await open();

    const color = (name: string) =>
      row(name).querySelector<HTMLElement>('.developer__color')!.style.getPropertyValue('--color');
    expect(color('Ada')).toBe('#00a8ff');
    expect(color('Linus')).toBe('#4cd137');
    // Grace leads no file, so the row shows the gray of the developers without a color.
    expect(color('Grace')).toBe('#808080');
  });

  it('lists the developers without colors when the lead authors cannot be loaded', async () => {
    getLeadAuthorsDetails.mockRejectedValue(new Error('Lead authors unavailable'));
    await open();

    expect(names()).toEqual(['Ada', 'Linus', 'Grace']);
    expect(element().querySelector('.developer__color')).toBeNull();
  });

  it('finds developers by name or e-mail', async () => {
    await open();

    await search('LOVELACE');
    expect(names()).toEqual(['Ada']);

    await search('li');
    expect(names()).toEqual(['Linus']);
    expect(text(element().querySelector('.developers__count'))).toBe('Developers shown: 1');
  });

  it('shows only active or inactive developers', async () => {
    await open();

    dropdown(0).selectionChange.emit('inactive');
    await settle();

    expect(names()).toEqual(['Grace']);
  });

  it('changes the order', async () => {
    await open();

    dropdown(1).selectionChange.emit('lastCommit');
    await settle();
    expect(names()).toEqual(['Linus', 'Ada', 'Grace']);

    dropdown(1).selectionChange.emit('name');
    await settle();
    expect(names()).toEqual(['Ada', 'Grace', 'Linus']);
  });

  it('offers to clear the filters only while any is set', async () => {
    await open();
    expect(element().querySelector('.developers__clear')).toBeNull();

    await search('nobody');

    expect(text(element().querySelector('.developers__empty p'))).toBe(
      'No developer matches these filters.',
    );

    await click(element().querySelector<HTMLElement>('.developers__clear'));

    expect(names()).toHaveLength(3);
    expect(element().querySelector<HTMLInputElement>('input[name="query"]')!.value).toBe('');
  });

  it('clears the search with its button', async () => {
    await open();
    expect(element().querySelector('.filters [iconBtn="close"]')).toBeNull();

    await search('ada');
    const clear = element().querySelector<HTMLElement>('.filters [iconBtn="close"]')!;
    expect(clear.getAttribute('aria-label')).toBe('Clear the search');
    await click(clear);

    expect(names()).toEqual(['Ada', 'Linus', 'Grace']);
    expect(element().querySelector<HTMLInputElement>('input[name="query"]')!.value).toBe('');
  });

  it('stays on the page when the search is submitted', async () => {
    await open();

    const submit = new Event('submit', { cancelable: true });
    element().querySelector('form.filters')!.dispatchEvent(submit);

    expect(submit.defaultPrevented).toBe(true);
  });

  it('says that there is no data when the analysis has no developers', async () => {
    authors = [];
    await open();

    expect(names()).toEqual([]);
    expect(text(element().querySelector('.developers__empty p'))).toBe('No data to display');
  });

  it('asks to select a developer until one is selected', async () => {
    await open();

    expect(text(element().querySelector('.developers__placeholder'))).toBe(
      'Select a developer to see their activity.',
    );
  });

  it('shows the profile of the selected developer and keeps them in the address', async () => {
    await open();

    await click(row('Linus'));

    expect(TestBed.inject(Router).url).toBe('/analysis/analysis-1/developers?developer=Linus');
    expect(row('Linus').getAttribute('aria-current')).toBe('true');
    expect(text(element().querySelector('.developer-profile__name'))).toBe('Linus');
  });

  it('clears the selection when the selected developer is clicked again', async () => {
    await open('/analysis/analysis-1/developers?developer=Linus');

    await click(row('Linus'));

    expect(TestBed.inject(Router).url).toBe('/analysis/analysis-1/developers');
    expect(row('Linus').getAttribute('aria-current')).toBeNull();
    expect(element().querySelector('.developer-profile')).toBeNull();
    expect(element().querySelector('.developers__placeholder')).not.toBeNull();
  });

  it('opens the developer given in the address', async () => {
    await open('/analysis/analysis-1/developers?developer=Grace');

    expect(text(element().querySelector('.developer-profile__name'))).toBe('Grace');
  });

  it('opens the recent changes with the commits of the developer', async () => {
    await open('/analysis/analysis-1/developers?developer=Ada');

    await click(element().querySelector<HTMLElement>('.developer-profile__commits'));

    expect(TestBed.inject(Router).url).toBe('/analysis/analysis-1/recent-changes?author=Ada');
  });

  it('always shows the filters on a wide screen', async () => {
    await open();

    expect(element().querySelector('form.filters')).not.toBeNull();
    expect(element().querySelector('.developers__filters-toggle')).toBeNull();
  });

  describe('on narrow screens', () => {
    beforeEach(() => narrowScreen.next(true));

    function filtersToggle(): HTMLButtonElement {
      return element().querySelector<HTMLButtonElement>('.developers__filters-toggle')!;
    }

    it('hides the filters until they are asked for, so the developers fit', async () => {
      await open();
      expect(element().querySelector('form.filters')).toBeNull();
      expect(text(filtersToggle())).toBe('Filters');
      expect(filtersToggle().getAttribute('aria-expanded')).toBe('false');
      expect(filtersToggle().hasAttribute('aria-controls')).toBe(false);
      expect(names()).toEqual(['Ada', 'Linus', 'Grace']);

      await click(filtersToggle());
      const form = element().querySelector('form.filters')!;
      expect(form).not.toBeNull();
      expect(filtersToggle().getAttribute('aria-expanded')).toBe('true');
      expect(filtersToggle().getAttribute('aria-controls')).toBe(form.id);

      await click(filtersToggle());
      expect(element().querySelector('form.filters')).toBeNull();
    });

    it('counts the filters set, but not the order of the list', async () => {
      await open();
      await click(filtersToggle());

      dropdown(1).selectionChange.emit('name');
      await settle();
      expect(text(filtersToggle())).toBe('Filters');

      await search('a');
      dropdown(0).selectionChange.emit('inactive');
      await settle();
      expect(text(filtersToggle())).toBe('Filters (2)');
    });

    it('keeps the search when the filters are hidden and opened again', async () => {
      await open();
      await click(filtersToggle());
      await search('ada');

      await click(filtersToggle());
      expect(names()).toEqual(['Ada']);
      await click(filtersToggle());

      expect(element().querySelector<HTMLInputElement>('.filters input[name="query"]')!.value).toBe(
        'ada',
      );
    });

    it('shows the list or the selected developer, with a way back to the list', async () => {
      await open();
      expect(element().querySelector('app-developer-profile')).toBeNull();

      await click(row('Ada'));
      expect(element().querySelector('.developers__list-panel')).toBeNull();
      expect(element().querySelector('app-developer-profile')).not.toBeNull();

      await click(element().querySelector<HTMLElement>('.developers__back'));
      expect(element().querySelector('.developers__list-panel')).not.toBeNull();
      expect(element().querySelector('app-developer-profile')).toBeNull();
    });
  });
});
