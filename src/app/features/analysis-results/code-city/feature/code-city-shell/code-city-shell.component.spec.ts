import { ChangeDetectionStrategy, Component, effect, inject, input } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { HttpErrorResponse } from '@angular/common/http';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { BreakpointObserver } from '@angular/cdk/layout';
import type { BreakpointState } from '@angular/cdk/layout';
import { BehaviorSubject, map } from 'rxjs';

import { getTranslocoModule } from '@app/core/transloco';
import { AnalysisResultsFacade } from '../../../analysis-results.facade';
import type { CodeCityData } from '../../../models/code-city.model';
import type { FileDetails } from '../../../models/file-details.model';
import { CodeCityStateService } from '../../data-access/code-city-state/code-city-state.service';
import { CodeCityTemplateDirective } from '../../ui/code-city-template/code-city-template.directive';
import { CITY_RENDERER_FACTORY, CodeCityComponent } from '../../ui/code-city/code-city.component';
import { SearchBarComponent } from '../../ui/search-bar/search-bar.component';
import type { PathColorData } from '../../ui/scene/scene.model';
import { createFakeRenderer, file, folder } from '../../ui/scene/scene-testing/scene-testing.utils';
import { CodeCityShellComponent } from './code-city-shell.component';

const CITY: CodeCityData = {
  cityNode: folder('/', folder('src', file('src/main.ts'), file('src/app.ts')), file('README.md')),
  cityItems: [
    { path: 'src', name: 'src', type: 'dir' },
    { path: 'src/main.ts', name: 'main.ts', type: 'file' },
    { path: 'src/app.ts', name: 'app.ts', type: 'file' },
    { path: 'README.md', name: 'README.md', type: 'file' },
  ],
};

/** Where the shell keeps that the user has been through its tour. */
const TOUR_SEEN_KEY = 'codeCityTourSeen';

const HOTSPOTS: PathColorData[] = [{ path: 'src/main.ts', color: 0xff0000, intensity: 1 }];
const CODE_STABILITY: PathColorData[] = [{ path: 'src/app.ts', color: 0x00ff00, intensity: 1 }];

/** Like the Code City pages: a sidebar template and the colors of the city, from route data. */
@Component({
  imports: [CodeCityTemplateDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ng-template shellTemplate
    ><p class="page-list">{{ name() }}</p></ng-template
  >`,
})
class PageComponent {
  private readonly state = inject(CodeCityStateService);

  readonly name = input.required<string>();
  readonly colors = input.required<PathColorData[]>();

  constructor() {
    effect((onCleanup) => {
      this.state.colorData.set(this.colors());
      onCleanup(() => this.state.colorData.set([]));
    });
  }
}

/**
 * The shell is rendered with its real city, search bar and explorer. The facade, the screen
 * width and WebGL are faked.
 */
describe('CodeCityShellComponent', () => {
  let harness: RouterTestingHarness;
  let narrowScreen: BehaviorSubject<boolean>;
  let getCodeCityData: ReturnType<typeof vi.fn<(id: string) => Promise<CodeCityData>>>;
  let getFileDetails: ReturnType<typeof vi.fn<(id: string, path: string) => Promise<FileDetails>>>;

  beforeEach(() => {
    narrowScreen = new BehaviorSubject(false);
    getCodeCityData = vi.fn(async () => CITY);
    // The explorer's file details are not what the shell shows.
    getFileDetails = vi.fn(() => new Promise<FileDetails>(() => {}));

    TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
      providers: [
        provideRouter(
          [
            {
              path: 'analysis/:id/code-city',
              component: CodeCityShellComponent,
              children: [
                {
                  path: 'hotspots',
                  component: PageComponent,
                  title: 'analysisResults.navbar.hotspots',
                  data: { name: 'Hotspots', colors: HOTSPOTS },
                },
                {
                  path: 'code-stability',
                  component: PageComponent,
                  data: { name: 'Code stability', colors: CODE_STABILITY },
                },
              ],
            },
          ],
          withComponentInputBinding(),
        ),
        { provide: AnalysisResultsFacade, useValue: { getCodeCityData, getFileDetails } },
        { provide: CITY_RENDERER_FACTORY, useValue: createFakeRenderer },
        {
          provide: BreakpointObserver,
          useValue: {
            observe: () =>
              narrowScreen.pipe(map((matches): BreakpointState => ({ matches, breakpoints: {} }))),
          },
        },
      ],
    });

    // The tour of the first visit has its own tests; elsewhere it would stand in the way.
    localStorage.setItem(TOUR_SEEN_KEY, 'true');
  });

  afterEach(() => {
    harness?.fixture.destroy();
    localStorage.clear();
  });

  /** Opens a page and waits until the city data is shown. */
  async function open(url = '/analysis/analysis-1/code-city/hotspots'): Promise<void> {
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

  function text(selector: string): string | null {
    return element().querySelector(selector)?.textContent?.trim() ?? null;
  }

  function city(): CodeCityComponent | null {
    return harness.fixture.debugElement.query(By.directive(CodeCityComponent))?.componentInstance;
  }

  /** The names in the explorer's list of a folder. */
  function explorerItems(): string[] {
    return Array.from(element().querySelectorAll('.repo-explorer-panel__item-name'), (name) =>
      name.textContent!.trim(),
    );
  }

  function explorerItem(name: string): HTMLButtonElement {
    const index = explorerItems().indexOf(name);
    return element().querySelectorAll<HTMLButtonElement>('.repo-explorer-panel__item')[index];
  }

  function hoveredInExplorer(): string[] {
    return explorerItems().filter((name) =>
      explorerItem(name).classList.contains('repo-explorer-panel__item--hovered'),
    );
  }

  function searchBar(): SearchBarComponent {
    return harness.fixture.debugElement.query(By.directive(SearchBarComponent)).componentInstance;
  }

  /** Types into the search bar, leaving its results open. */
  function type(query: string): HTMLInputElement {
    const input = element().querySelector<HTMLInputElement>('.search-bar__input')!;
    input.focus();
    input.value = query;
    input.dispatchEvent(new Event('input'));
    harness.detectChanges();
    return input;
  }

  /** What the city reports, as its pointer and keyboard handling would. */
  function inCity(change: (city: CodeCityComponent) => void): void {
    change(city()!);
    harness.detectChanges();
  }

  /**
   * Selects the first result of a search. The explorer then loads the file's details, which
   * never arrive, so the app does not become stable again.
   */
  function search(query: string): void {
    type(query);
    element().querySelector<HTMLButtonElement>('.search-bar__result')!.click();
    harness.detectChanges();
  }

  describe('on wide screens', () => {
    it('loads the city of the analysis and shows it with the search bar and the explorer', async () => {
      await open();

      expect(getCodeCityData).toHaveBeenCalledExactlyOnceWith('analysis-1');
      expect(city()!.cityNode()).toBe(CITY.cityNode);
      expect(element().querySelector('app-search-bar')).not.toBeNull();
      expect(text('.repo-explorer-panel__empty')).toBe(
        'Select a file or directory to view details',
      );
    });

    it('shows the sidebar of the open page and colors the city with its colors', async () => {
      await open();

      expect(text('.code-city-shell__sidebar .page-list')).toBe('Hotspots');
      expect(city()!.colorData()).toEqual(HOTSPOTS);
    });

    it('shows a file selected in the search bar in the explorer and the city', async () => {
      await open();

      search('main');

      expect(text('.repo-explorer-panel__title')).toBe('main.ts');
      expect(getFileDetails).toHaveBeenCalledWith('analysis-1', 'src/main.ts');
      expect(city()!.selectedNodePath()).toBe('src/main.ts');
    });

    it('keeps the city, the data and the selection when another page is opened', async () => {
      await open();
      const shownCity = city();
      search('main');

      await harness.navigateByUrl('/analysis/analysis-1/code-city/code-stability');
      harness.detectChanges();

      expect(text('.code-city-shell__sidebar .page-list')).toBe('Code stability');
      expect(city()).toBe(shownCity);
      expect(city()!.colorData()).toEqual(CODE_STABILITY);
      expect(city()!.selectedNodePath()).toBe('src/main.ts');
      expect(text('.repo-explorer-panel__title')).toBe('main.ts');
      expect(getCodeCityData).toHaveBeenCalledOnce();
    });

    it('starts and stops rotating the city with the play button', async () => {
      await open();
      const button = element().querySelector<HTMLButtonElement>('app-pause-play-button button')!;

      button.click();
      harness.detectChanges();
      expect(city()!.autoRotate()).toBe(true);

      button.click();
      harness.detectChanges();
      expect(city()!.autoRotate()).toBe(false);
    });

    it('opens the explorer at the root when the screen becomes narrow', async () => {
      await open();
      search('main');

      narrowScreen.next(true);
      harness.detectChanges();

      expect(text('.repo-explorer-panel__title')).toBe('/');
      expect(explorerItems()).toEqual(['src', 'README.md']);
    });
  });

  describe('sizing the column of panels', () => {
    function shell(): HTMLElement {
      return element().querySelector('.code-city-shell')!;
    }

    function handle(kind: 'sidebar' | 'panels'): HTMLElement {
      return element().querySelector(`.code-city-shell__resize-handle--${kind}`)!;
    }

    function press(kind: 'sidebar' | 'panels', key: string): void {
      handle(kind).dispatchEvent(new KeyboardEvent('keydown', { key }));
      harness.detectChanges();
    }

    function layout(): { width: string; upper: string; lower: string } {
      const style = shell().style;
      return {
        width: style.getPropertyValue('--sidebar-width'),
        upper: style.getPropertyValue('--upper-panel-rows'),
        lower: style.getPropertyValue('--lower-panel-rows'),
      };
    }

    it('starts with the default width and halves the height between the panels', async () => {
      await open();

      expect(layout()).toEqual({ width: '330px', upper: '50fr', lower: '50fr' });
      expect(handle('sidebar').getAttribute('aria-label')).toBe(
        'Resize the column of panels, or close it',
      );
      expect(handle('panels').getAttribute('aria-label')).toBe(
        'Resize the panels against each other, or close one of them',
      );
    });

    it('sets the width and the share of the panels with the handles, and remembers them', async () => {
      await open();

      press('sidebar', 'ArrowRight');
      press('panels', 'ArrowUp');

      expect(layout()).toEqual({ width: '350px', upper: '45fr', lower: '55fr' });
      expect(JSON.parse(localStorage.getItem('codeCityLayout')!)).toEqual({
        sidebarWidth: 350,
        upperPanelShare: 45,
      });
    });

    it('starts with the remembered layout, kept within the limits', async () => {
      localStorage.setItem(
        'codeCityLayout',
        JSON.stringify({ sidebarWidth: 9999, upperPanelShare: 30 }),
      );

      await open();

      expect(layout()).toEqual({ width: '560px', upper: '30fr', lower: '70fr' });
    });

    it('ignores a remembered layout it cannot read', async () => {
      localStorage.setItem('codeCityLayout', JSON.stringify({ sidebarWidth: 'wide' }));

      await open();

      expect(layout()).toEqual({ width: '330px', upper: '50fr', lower: '50fr' });
    });

    function panelNames(): string[] {
      return Array.from(element().querySelectorAll('.code-city-shell__panel-name'), (name) =>
        name.textContent!.trim(),
      );
    }

    function closedPanels(): number {
      return element().querySelectorAll('.code-city-shell__panel-content--hidden').length;
    }

    /** Whether an element is in the page but hidden by the shell's styles. */
    function hidden(selector: string): boolean {
      const shown = element().querySelector(selector)!;
      return getComputedStyle(shown.closest('.code-city-shell__panel-content')!).display === 'none';
    }

    it('closes the upper panel down to the name of the page, hiding its list', async () => {
      await open();
      expect(hidden('.page-list')).toBe(false);

      press('panels', 'Home');

      expect(layout()).toEqual({ width: '330px', upper: 'auto', lower: '1fr' });
      expect(panelNames()).toEqual(['Hotspots']);
      expect(element().querySelector('.code-city-shell__panel-name')!.getAttribute('title')).toBe(
        'Hotspots',
      );
      expect(hidden('.page-list')).toBe(true);
      expect(hidden('app-repo-explorer-panel')).toBe(false);
    });

    it('closes the explorer down to its name', async () => {
      await open();

      press('panels', 'End');

      expect(layout()).toEqual({ width: '330px', upper: '1fr', lower: 'auto' });
      expect(panelNames()).toEqual(['Repository explorer']);
      expect(hidden('app-repo-explorer-panel')).toBe(true);
      expect(hidden('.page-list')).toBe(false);
    });

    it('closes a panel made smaller than its least size, and opens it when made larger', async () => {
      localStorage.setItem(
        'codeCityLayout',
        JSON.stringify({ sidebarWidth: 300, upperPanelShare: 20 }),
      );
      await open();

      press('panels', 'ArrowUp');
      expect(closedPanels()).toBe(1);

      press('panels', 'ArrowDown');
      expect(closedPanels()).toBe(0);
      expect(layout()).toEqual({ width: '300px', upper: '20fr', lower: '80fr' });
    });

    it('opens a closed panel when the panels are set back to halves', async () => {
      await open();
      press('panels', 'End');

      press('panels', 'Enter');

      expect(panelNames()).toEqual([]);
      expect(layout()).toEqual({ width: '330px', upper: '50fr', lower: '50fr' });
    });

    it('remembers a closed panel', async () => {
      localStorage.setItem('codeCityLayout', JSON.stringify({ upperPanelShare: 0 }));

      await open();

      expect(panelNames()).toEqual(['Hotspots']);
    });

    function openSidebarButton(): HTMLButtonElement | null {
      return element().querySelector('.code-city-shell__open-sidebar');
    }

    function sidebarShown(): boolean {
      const sidebar = element().querySelector('.code-city-shell__sidebar')!;
      return getComputedStyle(sidebar).display !== 'none';
    }

    it('shows the column without the button that slides it out', async () => {
      await open();

      expect(sidebarShown()).toBe(true);
      expect(openSidebarButton()).toBeNull();
    });

    it('closes the column made narrower than its least width, keeping its panels', async () => {
      await open();

      press('sidebar', 'Home');

      expect(sidebarShown()).toBe(false);
      expect(element().querySelector('.page-list')).not.toBeNull();
      expect(openSidebarButton()!.getAttribute('aria-label')).toBe('Show the column of panels');
    });

    it('slides the closed column out as wide as at first with the button', async () => {
      localStorage.setItem('codeCityLayout', JSON.stringify({ sidebarWidth: 0 }));
      await open();
      expect(sidebarShown()).toBe(false);

      openSidebarButton()!.click();
      harness.detectChanges();

      expect(sidebarShown()).toBe(true);
      expect(openSidebarButton()).toBeNull();
      expect(layout().width).toBe('330px');
    });

    it('never closes the column on narrow screens', async () => {
      localStorage.setItem('codeCityLayout', JSON.stringify({ sidebarWidth: 0 }));
      narrowScreen.next(true);

      await open();

      expect(sidebarShown()).toBe(true);
      expect(openSidebarButton()).toBeNull();
    });
  });

  describe('shared selection, hover and keyboard navigation', () => {
    beforeEach(async () => {
      await open();
    });

    it('opens in the explorer the folder selected in the city, and marks the hovered file', () => {
      inCity((city) => city.selectedNodePath.set('/'));
      inCity((city) => city.hoveredNodePath.set('README.md'));

      expect(text('.repo-explorer-panel__title')).toBe('/');
      expect(hoveredInExplorer()).toEqual(['README.md']);
    });

    it('selects and hovers in the city what is clicked and pointed at in the explorer', () => {
      inCity((city) => city.selectedNodePath.set('/'));

      explorerItem('src').dispatchEvent(new MouseEvent('mouseenter'));
      harness.detectChanges();
      expect(city()!.hoveredNodePath()).toBe('src');

      explorerItem('src').click();
      harness.detectChanges();
      expect(city()!.selectedNodePath()).toBe('src');
      expect(explorerItems()).toEqual(['app.ts', 'main.ts']);
    });

    it('hovers in the city the search result under the pointer', () => {
      type('main');

      element().querySelector('.search-bar__result')!.dispatchEvent(new MouseEvent('mouseenter'));
      harness.detectChanges();

      expect(city()!.hoveredNodePath()).toBe('src/main.ts');
    });

    it('marks the search result of the building hovered in the city', () => {
      type('main');

      inCity((city) => city.hoveredNodePath.set('src/main.ts'));

      expect(
        element()
          .querySelector('.search-bar__result')!
          .classList.contains('search-bar__result--active'),
      ).toBe(true);
    });

    it('shares keyboard navigation between the search bar and the city', () => {
      const input = type('main');

      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
      harness.detectChanges();
      expect(city()!.keyboardNavigationActive()).toBe(true);

      inCity((city) => city.keyboardNavigationActive.set(false));
      expect(searchBar().keyboardNavigationActive()).toBe(false);
    });

    it('shares keyboard navigation between the explorer and the city', () => {
      inCity((city) => city.selectedNodePath.set('/'));
      const filter = element().querySelector<HTMLInputElement>(
        '.repo-explorer-panel__filter-input',
      )!;

      filter.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
      harness.detectChanges();
      expect(city()!.keyboardNavigationActive()).toBe(true);
      expect(city()!.hoveredNodePath()).toBe('src');

      explorerItem('README.md').dispatchEvent(new MouseEvent('mouseenter'));
      harness.detectChanges();
      expect(city()!.keyboardNavigationActive()).toBe(false);
    });
  });

  describe('on narrow screens', () => {
    beforeEach(() => {
      narrowScreen.next(true);
    });

    it('does not load the city', async () => {
      await open();

      expect(element().querySelector('app-code-city')).toBeNull();
      expect(text('.code-city-shell__mobile-notice')).toBe(
        'The code city visualization is not available on mobile devices.',
      );
    });

    it('opens the explorer at the root of the repository', async () => {
      await open();

      expect(text('.repo-explorer-panel__title')).toBe('/');
      expect(explorerItems()).toEqual(['src', 'README.md']);
    });

    it('still shows the sidebar of the open page', async () => {
      await open();

      expect(text('.code-city-shell__sidebar .page-list')).toBe('Hotspots');
    });
  });

  describe('the tour of the first visit', () => {
    beforeEach(() => {
      localStorage.removeItem(TOUR_SEEN_KEY);
    });

    function tourStep(): HTMLElement | null {
      return document.querySelector('app-tour-step [role="dialog"]');
    }

    function tourTitle(): string | undefined {
      return tourStep()?.querySelector('h2')?.textContent?.trim();
    }

    function tourButton(label: string): HTMLButtonElement {
      return Array.from(tourStep()!.querySelectorAll('button')).find(
        (button) => button.textContent?.trim() === label,
      )!;
    }

    it('presents the list, the city, the search bar and the explorer, one after another', async () => {
      await open();

      const titles = [tourTitle()];
      for (let step = 1; step < 4; step++) {
        tourButton('Next').click();
        titles.push(tourTitle());
      }

      expect(titles).toEqual([
        'Analysis perspective',
        'The code city',
        'Search',
        'The repository explorer',
      ]);
    });

    it('is not shown again once it is done', async () => {
      await open();
      for (let step = 1; step < 4; step++) tourButton('Next').click();

      tourButton('Done').click();
      await settle();

      expect(tourStep()).toBeNull();
      expect(localStorage.getItem(TOUR_SEEN_KEY)).toBe('true');
    });

    it('is not shown again once it is skipped', async () => {
      await open();

      tourButton('Skip').click();
      await settle();

      expect(tourStep()).toBeNull();
      expect(localStorage.getItem(TOUR_SEEN_KEY)).toBe('true');
    });

    it('is not shown when the user has already been through it', async () => {
      localStorage.setItem(TOUR_SEEN_KEY, 'true');

      await open();

      expect(tourStep()).toBeNull();
    });

    it('is not shown on narrow screens, which have no city', async () => {
      narrowScreen.next(true);

      await open();

      expect(tourStep()).toBeNull();
    });

    it('closes with its page and is shown again on the next visit', async () => {
      await open();

      harness.fixture.destroy();

      expect(tourStep()).toBeNull();
      expect(localStorage.getItem(TOUR_SEEN_KEY)).toBeNull();
    });
  });

  it('shows that the analysis was not found instead of the city', async () => {
    getCodeCityData.mockRejectedValue(new HttpErrorResponse({ status: 404 }));

    await open();

    expect(element().querySelector('app-analysis-not-found')).not.toBeNull();
    expect(element().querySelector('.code-city-shell')).toBeNull();
  });
});
