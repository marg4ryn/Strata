import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import type { ElementRef } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { ActivatedRoute, NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { BreakpointObserver } from '@angular/cdk/layout';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoPipe } from '@jsverse/transloco';
import { marker } from '@jsverse/transloco-keys-manager/marker';
import { filter, map, startWith } from 'rxjs';

import { TourService } from '@app/shared/ui';
import type { TourStep } from '@app/shared/ui';
import { AnalysisResultsFacade } from '../../../analysis-results.facade';
import { ResourcePageComponent } from '../../../ui/resource/resource-page/resource-page.component';
import { pageResource } from '../../../utils/page-resource/page-resource.utils';
import { CodeCityStateService } from '../../data-access/code-city-state/code-city-state.service';
import { CodeCityLayoutStorageService } from '../../data-access/code-city-layout-storage/code-city-layout-storage.service';
import { CodeCityTourStorageService } from '../../data-access/code-city-tour-storage/code-city-tour-storage.service';
import { ResizeHandleDirective } from '../../ui/resize-handle/resize-handle.directive';
import { CodeCityComponent } from '../../ui/code-city/code-city.component';
import { PausePlayButtonComponent } from '../../ui/pause-play-button/pause-play-button.component';
import { SearchBarComponent } from '../../ui/search-bar/search-bar.component';
import { RepoExplorerPanelComponent } from '../repo-explorer-panel/repo-explorer-panel.component';

/** Must match the narrow-screen media query in the stylesheet. */
const NARROW_SCREEN = '(max-width: 600px)';

/**
 * The width of the column of panels, in pixels. The stylesheet also keeps it under half the
 * window. Below `open.min` the column is closed.
 */
export const SIDEBAR_WIDTH = { default: 330, min: 0, max: 560, open: { min: 240 } };
/**
 * The upper panel's share of the column's height, in percent. Below `open.min` the upper panel
 * is closed, and above `open.max` the lower one.
 */
export const UPPER_PANEL_SHARE = { default: 50, min: 0, max: 100, open: { min: 20, max: 80 } };

/** A panel of the column closed down to its name. */
export type ClosedPanel = 'upper' | 'lower';

function clamp(value: unknown, range: { default: number; min: number; max: number }): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(Math.max(value, range.min), range.max)
    : range.default;
}

/**
 * Hosts the Code City pages (ADR 0018): the city, the search bar, the repository explorer and
 * the pause/play button stay mounted while the routed page changes.
 */
@Component({
  selector: 'app-code-city-shell',
  imports: [
    NgTemplateOutlet,
    RouterOutlet,
    TranslocoPipe,
    ResourcePageComponent,
    CodeCityComponent,
    SearchBarComponent,
    PausePlayButtonComponent,
    RepoExplorerPanelComponent,
    ResizeHandleDirective,
  ],
  providers: [CodeCityStateService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './code-city-shell.component.scss',
  templateUrl: './code-city-shell.component.html',
})
export class CodeCityShellComponent {
  private readonly breakpointObserver = inject(BreakpointObserver);
  private readonly facade = inject(AnalysisResultsFacade);
  private readonly layoutStorage = inject(CodeCityLayoutStorageService);
  private readonly tourStorage = inject(CodeCityTourStorageService);
  private readonly tour = inject(TourService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  protected readonly state = inject(CodeCityStateService);

  protected readonly SIDEBAR_WIDTH = SIDEBAR_WIDTH;
  protected readonly UPPER_PANEL_SHARE = UPPER_PANEL_SHARE;
  protected readonly EXPLORER_NAME_KEY = marker('analysisResults.codeCity.layout.explorer');

  private readonly savedLayout = this.layoutStorage.getLayout();
  /** Set by dragging the edge of the column of panels; the same for every analysis. */
  protected readonly sidebarWidth = signal(clamp(this.savedLayout?.sidebarWidth, SIDEBAR_WIDTH));
  /** Set by dragging the bar between the panels; the same for every analysis. */
  protected readonly upperPanelShare = signal(
    clamp(this.savedLayout?.upperPanelShare, UPPER_PANEL_SHARE),
  );

  private readonly sidebar = viewChild<ElementRef<HTMLElement>>('sidebar');
  private readonly listPanel = viewChild<ElementRef<HTMLElement>>('listPanel');
  private readonly codeCity = viewChild<ElementRef<HTMLElement>>('codeCity');
  private readonly searchBar = viewChild<ElementRef<HTMLElement>>('searchBar');
  private readonly explorerPanel = viewChild<ElementRef<HTMLElement>>('explorerPanel');
  /** Set once the tour has been offered on this visit. */
  private tourOffered = false;
  /** Turns the pointer's moves into the share of the panels. */
  protected readonly sidebarHeight = signal(0);

  readonly id = input.required<string>();

  protected readonly autoRotate = signal(false);

  protected readonly isNarrowScreen = toSignal(
    this.breakpointObserver.observe(NARROW_SCREEN).pipe(map(({ matches }) => matches)),
    { requireSync: true },
  );

  /** On narrow screens the panels stand one under the other, so none is closed there. */
  protected readonly closedPanel = computed((): ClosedPanel | null => {
    if (this.isNarrowScreen()) return null;
    const share = this.upperPanelShare();
    if (share < UPPER_PANEL_SHARE.open.min) return 'upper';
    if (share > UPPER_PANEL_SHARE.open.max) return 'lower';
    return null;
  });

  /** On narrow screens the column stands above the page, so it is not closed there. */
  protected readonly sidebarClosed = computed(
    () => !this.isNarrowScreen() && this.sidebarWidth() < SIDEBAR_WIDTH.open.min,
  );

  /** A closed panel takes only the height of its name, and the other one takes the rest. */
  protected readonly panelRows = computed(() => {
    const share = this.upperPanelShare();
    switch (this.closedPanel()) {
      case 'upper':
        return { upper: 'auto', lower: '1fr' };
      case 'lower':
        return { upper: '1fr', lower: 'auto' };
      default:
        return { upper: share + 'fr', lower: 100 - share + 'fr' };
    }
  });

  /** The name of the open page, which also names the upper panel when it is closed. */
  protected readonly pageTitleKey = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      startWith(null),
      map(() => this.route.snapshot.firstChild?.title ?? null),
    ),
    { initialValue: null },
  );

  protected readonly resource = pageResource(
    () => this.facade.getCodeCityData(this.id()),
    () => this.id(),
  );

  constructor() {
    effect(() => {
      this.layoutStorage.saveLayout({
        sidebarWidth: this.sidebarWidth(),
        upperPanelShare: this.upperPanelShare(),
      });
    });

    effect((onCleanup) => {
      const sidebar = this.sidebar()?.nativeElement;
      if (!sidebar) return;
      const observer = new ResizeObserver(() => this.sidebarHeight.set(sidebar.clientHeight));
      observer.observe(sidebar);
      onCleanup(() => observer.disconnect());
    });

    // Without the city, the explorer is the only way to browse the repository, so it starts
    // at the root instead of asking to select a file in the city.
    effect(() => {
      if (this.isNarrowScreen()) {
        untracked(() => this.state.selectedNodePath.set('/'));
      }
    });

    // The first time the city is shown, a short tour presents its parts. Narrow screens have no
    // city, so they get no tour. It starts after the next render, once the layout is in place.
    effect(() => {
      // A closed column hides most of what the tour shows, so it waits until the column opens.
      if (!this.sidebar() || this.isNarrowScreen() || this.sidebarClosed() || this.tourOffered) {
        return;
      }
      this.tourOffered = true;
      if (this.tourStorage.wasSeen()) return;
      afterNextRender(() => void this.startTour(), { injector: this.injector });
    });
  }

  /** Slides the closed column out again, as wide as at first. */
  protected openSidebar(): void {
    this.sidebarWidth.set(SIDEBAR_WIDTH.default);
  }

  private async startTour(): Promise<void> {
    const steps = this.tourSteps();
    if (!steps) return;
    const result = await this.tour.start(steps, this.destroyRef);
    // Leaving the page in the middle of the tour shows it again next time.
    if (result !== 'closed') this.tourStorage.markSeen();
  }

  private tourSteps(): TourStep[] | null {
    const listPanel = this.listPanel()?.nativeElement;
    const codeCity = this.codeCity()?.nativeElement;
    const searchBar = this.searchBar()?.nativeElement;
    const explorerPanel = this.explorerPanel()?.nativeElement;
    if (!listPanel || !codeCity || !searchBar || !explorerPanel) return null;

    return [
      {
        target: listPanel,
        titleKey: marker('analysisResults.codeCity.tour.list.title'),
        textKey: marker('analysisResults.codeCity.tour.list.text'),
        placement: 'right',
      },
      {
        target: codeCity,
        titleKey: marker('analysisResults.codeCity.tour.city.title'),
        textKey: marker('analysisResults.codeCity.tour.city.text'),
        placement: 'center',
      },
      {
        target: searchBar,
        titleKey: marker('analysisResults.codeCity.tour.search.title'),
        textKey: marker('analysisResults.codeCity.tour.search.text'),
        placement: 'below',
      },
      {
        target: explorerPanel,
        titleKey: marker('analysisResults.codeCity.tour.explorer.title'),
        textKey: marker('analysisResults.codeCity.tour.explorer.text'),
        placement: 'right',
      },
    ];
  }
}
