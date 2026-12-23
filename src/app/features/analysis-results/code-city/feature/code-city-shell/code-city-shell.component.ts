import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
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
import { CodeCityTourStorageService } from '../../data-access/code-city-tour-storage/code-city-tour-storage.service';
import { SplitPaneComponent } from '../../../ui/split-pane/split-pane.component';
import { CodeCityComponent } from '../../ui/code-city/code-city.component';
import { PausePlayButtonComponent } from '../../ui/pause-play-button/pause-play-button.component';
import { SearchBarComponent } from '../../ui/search-bar/search-bar.component';
import { RepoExplorerPanelComponent } from '../repo-explorer-panel/repo-explorer-panel.component';

/** Must match the narrow-screen media query in the stylesheet. */
const NARROW_SCREEN = '(max-width: 600px)';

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
    SplitPaneComponent,
  ],
  providers: [CodeCityStateService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './code-city-shell.component.scss',
  templateUrl: './code-city-shell.component.html',
})
export class CodeCityShellComponent {
  private readonly breakpointObserver = inject(BreakpointObserver);
  private readonly facade = inject(AnalysisResultsFacade);
  private readonly tourStorage = inject(CodeCityTourStorageService);
  private readonly tour = inject(TourService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  protected readonly state = inject(CodeCityStateService);

  protected readonly EXPLORER_NAME_KEY = marker('analysisResults.codeCity.layout.explorer');

  private readonly splitPane = viewChild('splitPane', { read: SplitPaneComponent });
  private readonly codeCity = viewChild<ElementRef<HTMLElement>>('codeCity');
  private readonly searchBar = viewChild<ElementRef<HTMLElement>>('searchBar');
  /** Set once the tour has been offered on this visit. */
  private tourOffered = false;

  readonly id = input.required<string>();

  protected readonly autoRotate = signal(false);

  protected readonly isNarrowScreen = toSignal(
    this.breakpointObserver.observe(NARROW_SCREEN).pipe(map(({ matches }) => matches)),
    { requireSync: true },
  );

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

  // Without the city, the explorer is the only way to browse the repository, so it starts
  // at the root instead of asking to select a file in the city.
  private readonly openRootOnNarrowScreens = effect(() => {
    if (this.isNarrowScreen()) {
      untracked(() => this.state.selectedNodePath.set('/'));
    }
  });

  // The first time the city is shown, a short tour presents its parts. Narrow screens have no
  // city, so they get no tour. It starts after the next render, once the layout is in place.
  private readonly offerTour = effect(() => {
    // A closed column hides most of what the tour shows, so it waits until the column opens.
    const splitPane = this.splitPane();
    if (!splitPane || this.isNarrowScreen() || splitPane.sidebarClosed() || this.tourOffered) {
      return;
    }
    this.tourOffered = true;
    if (this.tourStorage.wasSeen()) return;
    afterNextRender(() => void this.startTour(splitPane), { injector: this.injector });
  });

  private async startTour(splitPane: SplitPaneComponent): Promise<void> {
    const result = await this.tour.start(this.tourSteps(splitPane), this.destroyRef);
    // Leaving the page in the middle of the tour shows it again next time.
    if (result !== 'closed') this.tourStorage.markSeen();
  }

  /** The city and the search bar are rendered together with the column of panels. */
  private tourSteps(splitPane: SplitPaneComponent): TourStep[] {
    const listPanel = splitPane.upperPanel().nativeElement;
    const codeCity = this.codeCity()!.nativeElement;
    const searchBar = this.searchBar()!.nativeElement;
    const explorerPanel = splitPane.lowerPanel().nativeElement;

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
        placement: 'inside-top-right',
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
