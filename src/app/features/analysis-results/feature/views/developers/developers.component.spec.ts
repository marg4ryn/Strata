import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { BreakpointObserver } from '@angular/cdk/layout';
import type { BreakpointState } from '@angular/cdk/layout';
import { BehaviorSubject, map } from 'rxjs';

import { getTranslocoModule } from '@app/core/transloco';
import { UI_VARIANTS_TOKEN } from '@app/core/ui-variants';
import type { UiVariants } from '@app/core/ui-variants';
import { DropdownComponent } from '@app/shared/ui';
import { AnalysisResultsFacade } from '../../../analysis-results.facade';
import type { AuthorStatistics } from '../../../models/author-statistics.model';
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

@Component({ template: '' })
class RecentChangesStubComponent {}

/**
 * The page is rendered with its real list, filters and profile, behind the router so the
 * selected developer is read from the address. The facade and the screen width are faked.
 */
describe('DevelopersComponent', () => {
  let harness: RouterTestingHarness;
  let narrowScreen: BehaviorSubject<boolean>;
  let variants: UiVariants;

  beforeEach(() => {
    narrowScreen = new BehaviorSubject(false);
    variants = { metricScale: 'a', developerList: 'a' };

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
            getRepositorySummary: vi.fn(
              async () => ({ authors: DEVELOPERS }) as unknown as RepositorySummary,
            ),
          },
        },
        { provide: UI_VARIANTS_TOKEN, useFactory: () => variants },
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
    expect(text(ada.querySelector('.developer__meta'))).toBe('Last commit: Mar 1, 2024');
    expect(text(ada.querySelector('.developer__commits'))).toBe('Commits: 50');
    expect(ada.querySelector<HTMLElement>('.developer__share-fill')!.style.width).toBe('50%');
    expect(row('Grace').querySelector('.developer__badge')).not.toBeNull();
    expect(ada.querySelector('.developer__badge')).toBeNull();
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

  it('offers to clear the filters when no developer matches them', async () => {
    await open();
    await search('nobody');

    expect(text(element().querySelector('.developers__empty p'))).toBe(
      'No developer matches these filters.',
    );

    await click(element().querySelector<HTMLElement>('.developers__clear'));

    expect(names()).toHaveLength(3);
    expect(element().querySelector<HTMLInputElement>('input[name="query"]')!.value).toBe('');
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

  describe('on narrow screens', () => {
    beforeEach(() => narrowScreen.next(true));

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

  describe('in variant B', () => {
    beforeEach(() => {
      variants = { ...variants, developerList: 'b' };
    });

    function card(name: string): HTMLButtonElement {
      return Array.from(element().querySelectorAll<HTMLButtonElement>('.developer-card')).find(
        (button) => text(button.querySelector('.developer-card__name')) === name,
      )!;
    }

    it('shows the developers as cards, in the same order', async () => {
      await open();

      expect(element().querySelector('.developers__items')).toBeNull();
      expect(Array.from(element().querySelectorAll('.developer-card__name'), text)).toEqual([
        'Ada',
        'Linus',
        'Grace',
      ]);

      const ada = card('Ada');
      expect(text(ada.querySelector('.developer-card__avatar'))).toBe('AD');
      expect(text(ada.querySelector('.developer-card__commits'))).toBe('Commits: 50');
      expect(ada.querySelector<HTMLElement>('.developer-card__share-fill')!.style.width).toBe(
        '50%',
      );
      expect(text(ada.querySelector('.developer-card__share-value'))).toBe('50%');
      expect(card('Grace').querySelector('.developer-card__badge')).not.toBeNull();
      expect(ada.querySelector('.developer-card__badge')).toBeNull();
    });

    it('shows the profile of the developer whose card is clicked', async () => {
      await open();

      await click(card('Linus'));

      expect(card('Linus').getAttribute('aria-current')).toBe('true');
      expect(text(element().querySelector('.developer-profile__name'))).toBe('Linus');
    });
  });
});
