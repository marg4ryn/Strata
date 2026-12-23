import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  linkedSignal,
  resource,
  signal,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { BreakpointObserver } from '@angular/cdk/layout';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoPipe } from '@jsverse/transloco';
import { marker } from '@jsverse/transloco-keys-manager/marker';
import { map } from 'rxjs';

import {
  ButtonDirective,
  DropdownComponent,
  IconButtonDirective,
  InfoTooltipComponent,
  NavLinkDirective,
  LocalizedDatePipe,
  LocalizedNumberPipe,
} from '@app/shared/ui';
import type { DropdownOption } from '@app/shared/ui';
import { delayedLoading } from '@app/shared/utils';
import { AnalysisResultsFacade } from '../../../analysis-results.facade';
import type { Commit, CommitFilters, Page } from '../../../models/commits.model';
import { CommitDetailsComponent } from '../../../ui/commits/commit-details/commit-details.component';
import { LineChangesComponent } from '../../../ui/commits/line-changes/line-changes.component';
import { AnalysisErrorComponent } from '../../../ui/resource/analysis-error/analysis-error.component';
import { AnalysisLoadingComponent } from '../../../ui/resource/analysis-loading/analysis-loading.component';
import { ResourcePageComponent } from '../../../ui/resource/resource-page/resource-page.component';
import { groupCommitsByDay } from '../../../utils/commits/commits.utils';

/** Commits asked for at a time; the server caps it at 100. */
const PAGE_SIZE = 50;

/** How long to wait after the last key press before searching, in milliseconds. */
const TYPING_DELAY = 300;

/** Must match the narrow-screen media query in the stylesheet. */
const NARROW_SCREEN = '(max-width: 900px)';

/** The filters as the user sets them; an empty text or date is not applied. */
interface FilterValues {
  query: string;
  author: string;
  path: string;
  from: string;
  to: string;
  hideMerges: boolean;
}

type TypedFilter = 'query' | 'path';
type DateFilter = 'from' | 'to';

const NO_FILTERS: FilterValues = {
  query: '',
  author: '',
  path: '',
  from: '',
  to: '',
  hideMerges: false,
};

/**
 * The commits of the analysed range, newest first and grouped by day, with filters. Selecting a
 * commit shows what it changed next to the list; the selected commit is kept in the address
 * (`?commit=`), so it can be shared and survives a reload.
 */
@Component({
  selector: 'app-recent-changes',
  imports: [
    AnalysisErrorComponent,
    AnalysisLoadingComponent,
    ButtonDirective,
    CommitDetailsComponent,
    DropdownComponent,
    IconButtonDirective,
    InfoTooltipComponent,
    NavLinkDirective,
    LineChangesComponent,
    LocalizedDatePipe,
    LocalizedNumberPipe,
    ResourcePageComponent,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './recent-changes.component.html',
  styleUrl: './recent-changes.component.scss',
})
export class RecentChangesComponent {
  private readonly facade = inject(AnalysisResultsFacade);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly breakpointObserver = inject(BreakpointObserver);

  readonly id = input.required<string>();
  /** The hash of the selected commit, from the `commit` query parameter. */
  readonly commit = input<string>();

  protected readonly isNarrowScreen = toSignal(
    this.breakpointObserver.observe(NARROW_SCREEN).pipe(map(({ matches }) => matches)),
    { requireSync: true },
  );

  /** An author to show the commits of, from the `author` query parameter, e.g. from the developers. */
  readonly author = input<string>();
  /** A file to show the commits of, from the `path` query parameter, e.g. from the Code City. */
  readonly path = input<string>();

  /** The filters given in the address. */
  private readonly addressFilters = computed<FilterValues>(() => ({
    ...NO_FILTERS,
    author: this.author() ?? '',
    path: this.path() ?? '',
  }));

  /** Starts again from the filters in the address whenever they change. */
  protected readonly filters = linkedSignal(() => this.addressFilters());
  /** How many filters are set; the dates count one each. */
  protected readonly activeFilterCount = computed(() => {
    const filters = this.filters();
    return (Object.keys(NO_FILTERS) as (keyof FilterValues)[]).filter(
      (key) => filters[key] !== NO_FILTERS[key],
    ).length;
  });
  protected readonly hasFilters = computed(() => this.activeFilterCount() > 0);

  /**
   * Whether the filters are opened on a narrow screen. They would take its whole height, so there
   * they are hidden until asked for; a wide screen always shows them.
   */
  protected readonly filtersOpen = signal(false);
  protected readonly showFilters = computed(() => !this.isNarrowScreen() || this.filtersOpen());

  /**
   * What is typed in the text fields; it becomes a filter once the user stops typing. Starts
   * again with the filters, from the address.
   */
  protected readonly typed = linkedSignal<Pick<FilterValues, TypedFilter>>(() => {
    const { query, path } = this.addressFilters();
    return { query, path };
  });
  private readonly typingTimers = new Map<TypedFilter, ReturnType<typeof setTimeout>>();

  /** The summary is already loaded by the shell, so it comes from the cache. */
  private readonly summary = resource({
    params: () => this.id(),
    loader: ({ params }) => this.facade.getRepositorySummary(params),
  });

  protected readonly authorOptions = computed<DropdownOption<string>[]>(() => {
    const authors = this.summary.hasValue() ? this.summary.value().authors : [];
    return [
      { value: '', labelKey: marker('analysisResults.recentChanges.filters.allAuthors') },
      ...authors
        .map((author) => author.name)
        .sort((a, b) => a.localeCompare(b))
        .map((name) => ({ value: name, label: name })),
    ];
  });

  protected readonly analysisRange = computed(() => {
    if (!this.summary.hasValue()) return { start: '', end: '' };
    const info = this.summary.value().details.info;
    return { start: info.analysisRangeStartDate, end: info.analysisRangeEndDate };
  });

  protected readonly firstPage = resource({
    params: () => ({ id: this.id(), filters: this.filters() }),
    loader: ({ params }) =>
      this.facade.getCommits(params.id, { ...toRequest(params.filters), page: 0, size: PAGE_SIZE }),
  });

  /** The pages loaded with "show more"; a new first page starts the list again. */
  private readonly morePages = linkedSignal<Page<Commit> | undefined, Page<Commit>[]>({
    source: () => this.firstPage.value(),
    computation: () => [],
  });

  protected readonly loadingMore = signal(false);
  protected readonly loadMoreFailed = linkedSignal(() => {
    this.firstPage.value();
    return false;
  });

  /** Read only while the first page is shown, so the first page is always there. */
  protected readonly commits = computed(() => [
    ...this.firstPage.value()!.content,
    ...this.morePages().flatMap((page) => page.content),
  ]);

  protected readonly days = computed(() => groupCommitsByDay(this.commits()));

  private readonly lastPage = computed(() => this.morePages().at(-1) ?? this.firstPage.value());
  protected readonly hasMore = computed(() => this.lastPage()?.last === false);

  protected readonly details = resource({
    params: () => {
      const hash = this.commit();
      return hash ? { id: this.id(), hash } : undefined;
    },
    loader: ({ params }) => this.facade.getCommitDetails(params.id, params.hash),
  });

  protected readonly showDetailsLoading = delayedLoading(
    () => this.details.isLoading(),
    () => 200,
    () => 300,
  );

  protected readonly detailsNotFound = computed(() => {
    const error = this.details.error();
    return error instanceof HttpErrorResponse && error.status === 404;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.typingTimers.forEach(clearTimeout));
  }

  /** Selects a commit, or clears the selection when the selected one is clicked again. */
  protected toggle(hash: string): void {
    this.navigateToCommit(hash === this.commit() ? null : hash);
  }

  protected closeDetails(): void {
    this.navigateToCommit(null);
  }

  protected onTyped(key: TypedFilter, event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.typed.update((typed) => ({ ...typed, [key]: value }));
    clearTimeout(this.typingTimers.get(key));
    this.typingTimers.set(
      key,
      setTimeout(() => this.setFilter(key, value.trim()), TYPING_DELAY),
    );
  }

  /** Empties a text field and drops its filter at once, without waiting as for typing. */
  protected clearTyped(key: TypedFilter): void {
    clearTimeout(this.typingTimers.get(key));
    this.typed.update((typed) => ({ ...typed, [key]: '' }));
    this.setFilter(key, '');
  }

  protected onDateChange(key: DateFilter, event: Event): void {
    this.setFilter(key, (event.target as HTMLInputElement).value);
  }

  protected onHideMergesChange(event: Event): void {
    this.setFilter('hideMerges', (event.target as HTMLInputElement).checked);
  }

  protected filterByAuthor(author: string): void {
    this.setFilter('author', author);
    this.showListOnNarrowScreen();
  }

  /** Shows the commits that changed a file, e.g. one picked in the selected commit. */
  protected filterByPath(path: string): void {
    clearTimeout(this.typingTimers.get('path'));
    this.typed.update((typed) => ({ ...typed, path }));
    this.setFilter('path', path);
    this.showListOnNarrowScreen();
  }

  protected clearFilters(): void {
    this.typingTimers.forEach(clearTimeout);
    this.typed.set({ query: '', path: '' });
    this.filters.set(NO_FILTERS);
  }

  /** Called from the list, so the first page, and with it the last one, is always there. */
  protected async loadMore(): Promise<void> {
    // A second click can come before the button is disabled.
    if (this.loadingMore()) return;
    const first = this.firstPage.value()!;
    const last = this.lastPage()!;

    this.loadingMore.set(true);
    this.loadMoreFailed.set(false);
    try {
      const page = await this.facade.getCommits(this.id(), {
        ...toRequest(this.filters()),
        page: last.number + 1,
        size: PAGE_SIZE,
      });
      // The filters may have changed meanwhile; the page then belongs to a list no longer shown.
      if (this.firstPage.value() === first) this.morePages.update((pages) => [...pages, page]);
    } catch {
      if (this.firstPage.value() === first) this.loadMoreFailed.set(true);
    } finally {
      this.loadingMore.set(false);
    }
  }

  private setFilter<K extends keyof FilterValues>(key: K, value: FilterValues[K]): void {
    this.filters.update((filters) => ({ ...filters, [key]: value }));
  }

  /** A narrow screen shows the list or the details; a filter set from the details needs the list. */
  private showListOnNarrowScreen(): void {
    if (this.isNarrowScreen() && this.commit()) this.closeDetails();
  }

  private navigateToCommit(hash: string | null): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { commit: hash },
      queryParamsHandling: 'merge',
      scroll: 'manual',
    });
  }
}

function toRequest(filters: FilterValues): CommitFilters {
  return {
    query: filters.query || undefined,
    author: filters.author || undefined,
    path: filters.path || undefined,
    from: filters.from || undefined,
    to: filters.to || undefined,
    merges: filters.hideMerges ? false : undefined,
  };
}
