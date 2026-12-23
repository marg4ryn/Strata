import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  resource,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { BreakpointObserver } from '@angular/cdk/layout';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { marker } from '@jsverse/transloco-keys-manager/marker';
import { map } from 'rxjs';

import {
  DropdownComponent,
  IconButtonDirective,
  InfoTooltipComponent,
  LocalizedNumberPipe,
  NavLinkDirective,
} from '@app/shared/ui';
import type { DropdownOption } from '@app/shared/ui';
import { AnalysisResultsFacade } from '../../../analysis-results.facade';
import { toHex } from '../../../code-city/utils/color/color.utils';
import {
  countLeadAuthors,
  developerColors,
  FALLBACK_DEVELOPER_COLOR,
} from '../../../utils/developer-colors/developer-colors.utils';
import { DeveloperProfileComponent } from '../../../ui/developer-profile/developer-profile.component';
import { ResourcePageComponent } from '../../../ui/resource/resource-page/resource-page.component';
import {
  commitShare,
  filterDevelopers,
  sortDevelopers,
} from '../../../utils/developers/developers.utils';
import type { DeveloperSort, DeveloperStatus } from '../../../utils/developers/developers.utils';
import { pageResource } from '../../../utils/page-resource/page-resource.utils';

/** Must match the narrow-screen media query in the stylesheet. */
const NARROW_SCREEN = '(max-width: 900px)';

/**
 * Everyone who committed in the analysed range, with a search, a status filter and an order.
 * Selecting a developer shows their profile next to the list; the selected developer is kept in
 * the address (`?developer=`), so it can be shared and survives a reload.
 */
@Component({
  selector: 'app-developers',
  imports: [
    DeveloperProfileComponent,
    DropdownComponent,
    IconButtonDirective,
    InfoTooltipComponent,
    LocalizedNumberPipe,
    NavLinkDirective,
    ResourcePageComponent,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './developers.component.html',
  styleUrl: './developers.component.scss',
})
export class DevelopersComponent {
  private readonly facade = inject(AnalysisResultsFacade);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly breakpointObserver = inject(BreakpointObserver);
  private readonly transloco = inject(TranslocoService);

  readonly id = input.required<string>();
  /** The name of the selected developer, from the `developer` query parameter. */
  readonly developer = input<string>();

  protected readonly isNarrowScreen = toSignal(
    this.breakpointObserver.observe(NARROW_SCREEN).pipe(map(({ matches }) => matches)),
    { requireSync: true },
  );

  protected readonly statusOptions: DropdownOption<DeveloperStatus>[] = [
    { value: 'all', labelKey: marker('analysisResults.developers.filters.status.all') },
    { value: 'active', labelKey: marker('analysisResults.developers.filters.status.active') },
    { value: 'inactive', labelKey: marker('analysisResults.developers.filters.status.inactive') },
  ];

  protected readonly sortOptions: DropdownOption<DeveloperSort>[] = [
    { value: 'commits', labelKey: marker('analysisResults.developers.filters.sort.commits') },
    {
      value: 'linesChanged',
      labelKey: marker('analysisResults.developers.filters.sort.linesChanged'),
    },
    { value: 'leadFiles', labelKey: marker('analysisResults.developers.filters.sort.leadFiles') },
    { value: 'lastCommit', labelKey: marker('analysisResults.developers.filters.sort.lastCommit') },
    { value: 'name', labelKey: marker('analysisResults.developers.filters.sort.name') },
  ];

  protected readonly query = signal('');
  protected readonly status = signal<DeveloperStatus>('all');
  protected readonly sort = signal<DeveloperSort>('commits');

  /** The summary is already loaded by the shell, so it comes from the cache. */
  protected readonly resource = pageResource(
    () => this.facade.getRepositorySummary(this.id()),
    () => this.id(),
  );

  /**
   * The files each developer leads, which give them their color. Loaded apart from the summary,
   * so the list does not wait for it and still shows when it cannot be loaded, only without colors.
   */
  private readonly leadAuthors = resource({
    params: () => this.id(),
    loader: ({ params }) => this.facade.getLeadAuthorsDetails(params),
  });

  private readonly activeLang = toSignal(this.transloco.langChanges$, {
    initialValue: this.transloco.getActiveLang(),
  });

  /** The developers' colors as the Code City paints them; none until the lead authors load. */
  private readonly colors = computed(() =>
    this.leadAuthors.hasValue()
      ? developerColors(countLeadAuthors(this.leadAuthors.value()), this.activeLang())
      : null,
  );

  /** Read only by the page's content, which the resource page shows once the summary is loaded. */
  private readonly developers = computed(() => this.resource.value()!.authors);

  protected readonly totalCommits = computed(() =>
    this.developers().reduce((sum, developer) => sum + developer.commits, 0),
  );

  protected readonly shown = computed(() =>
    sortDevelopers(filterDevelopers(this.developers(), this.query(), this.status()), this.sort()),
  );

  protected readonly selected = computed(
    () => this.developers().find((developer) => developer.name === this.developer()) ?? null,
  );

  /** How many filters are set; the order of the list is not one. */
  protected readonly activeFilterCount = computed(
    () => Number(this.query().trim() !== '') + Number(this.status() !== 'all'),
  );
  protected readonly hasFilters = computed(() => this.activeFilterCount() > 0);

  /**
   * Whether the filters are opened on a narrow screen. They would push the developers down, so
   * there they are hidden until asked for; a wide screen always shows them.
   */
  protected readonly filtersOpen = signal(false);
  protected readonly showFilters = computed(() => !this.isNarrowScreen() || this.filtersOpen());

  protected share(commits: number): number {
    return commitShare(commits, this.totalCommits());
  }

  /** The developer's color as a CSS color, or null while the colors are not known. */
  protected color(name: string): string | null {
    const colors = this.colors();
    return colors ? toHex(colors.get(name) ?? FALLBACK_DEVELOPER_COLOR) : null;
  }

  protected onQueryInput(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  protected clearFilters(): void {
    this.query.set('');
    this.status.set('all');
  }

  protected select(name: string | null): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { developer: name },
      queryParamsHandling: 'merge',
      scroll: 'manual',
    });
  }

  /** Selects the developer, or clears the selection when they are already selected. */
  protected toggle(name: string): void {
    this.select(name === this.developer() ? null : name);
  }

  /** Opens the recent changes, showing only the commits of the developer. */
  protected showCommits(name: string): void {
    this.router.navigate(['../recent-changes'], {
      relativeTo: this.route,
      queryParams: { author: name },
    });
  }
}
