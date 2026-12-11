import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  linkedSignal,
  model,
  resource,
  viewChild,
} from '@angular/core';
import type { ElementRef } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoService, TranslocoPipe } from '@jsverse/transloco';

import {
  LoadingSpinnerComponent,
  IconButtonDirective,
  LocalizedNumberPipe,
  NavLinkDirective,
} from '@app/shared/ui';
import { delayedLoading } from '@app/shared/utils';
import type { CityNode } from '../../../models/code-city.model';
import type { FileDetails } from '../../../models/file-details.model';
import { AnalysisResultsFacade } from '../../../analysis-results.facade';
import {
  fileMetrics,
  NO_CONTEXT,
  repositoryContext,
} from '../../utils/file-metrics/file-metrics.utils';
import type { RepositorySources } from '../../utils/file-metrics/file-metrics.utils';
import { listHover } from '../../utils/list-hover/list-hover.utils';
import { navigateList } from '../../utils/list-navigation/list-navigation.utils';
import { searchNodes } from '../../utils/node-search/node-search.utils';
import { FileMetricsComponent } from '../../ui/file-metrics/file-metrics.component';
import { NodeIconComponent } from '../../ui/node-icon/node-icon.component';

/** A node of the repository tree with the folder that contains it. */
interface TreeEntry {
  node: CityNode;
  parent: CityNode | null;
}

let nextId = 0;

@Component({
  selector: 'app-repo-explorer-panel',
  imports: [
    TranslocoPipe,
    FileMetricsComponent,
    LoadingSpinnerComponent,
    LocalizedNumberPipe,
    IconButtonDirective,
    NavLinkDirective,
    NodeIconComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './repo-explorer-panel.component.scss',
  templateUrl: './repo-explorer-panel.component.html',
})
export class RepoExplorerPanelComponent {
  private readonly facade = inject(AnalysisResultsFacade);
  private readonly transloco = inject(TranslocoService);
  private readonly injector = inject(Injector);

  readonly id = input.required<string>();
  readonly cityNode = input<CityNode | null>(null);
  readonly delay = input(200);
  readonly minDisplay = input(300);

  readonly selectedNodePath = model<string | null>(null);
  readonly hoveredNodePath = model<string | null>(null);
  /** While the items are browsed with the keyboard, the city ignores the pointer's hover. */
  readonly keyboardNavigationActive = model(false);

  /** Links the filter to the list it controls. */
  protected readonly listId = `repo-explorer-list-${nextId++}`;

  private readonly title = viewChild<ElementRef<HTMLElement>>('title');

  private readonly activeLang = toSignal(this.transloco.langChanges$, {
    initialValue: this.transloco.getActiveLang(),
  });

  private readonly treeByPath = computed(() => {
    const entries = new Map<string, TreeEntry>();
    const visit = (node: CityNode, parent: CityNode | null): void => {
      entries.set(node.path, { node, parent });
      node.children?.forEach((child) => visit(child, node));
    };
    const root = this.cityNode();
    if (root !== null) visit(root, null);
    return entries;
  });

  private readonly selectedEntry = computed(() => {
    const path = this.selectedNodePath();
    return path === null ? undefined : this.treeByPath().get(path);
  });

  protected readonly selectedNode = computed(() => this.selectedEntry()?.node ?? null);
  protected readonly parentNode = computed(() => this.selectedEntry()?.parent ?? null);

  /** Filters the items of the open folder by name; cleared when another node is opened. */
  protected readonly filter = linkedSignal({ source: this.selectedNode, computation: () => '' });

  protected readonly visibleChildren = computed(() =>
    searchNodes(this.selectedNode()?.children ?? [], this.filter(), this.activeLang()),
  );

  protected readonly hover = listHover(this.hoveredNodePath, () =>
    this.visibleChildren().map((child) => child.path),
  );

  protected readonly fileDetails = resource<
    FileDetails,
    { analysisId: string; filePath: string } | undefined
  >({
    params: () => {
      const node = this.selectedNode();
      return node?.type === 'file' ? { analysisId: this.id(), filePath: node.path } : undefined;
    },
    loader: ({ params }) => this.facade.getFileDetails(params.analysisId, params.filePath),
  });

  protected readonly details = computed(() =>
    this.fileDetails.hasValue() ? this.fileDetails.value() : undefined,
  );

  /** Becomes true with the first file opened, and stays true while folders are browsed. */
  private readonly fileOpened = linkedSignal<CityNode | null, boolean>({
    source: this.selectedNode,
    computation: (node, previous) => (previous?.value ?? false) || node?.type === 'file',
  });

  /**
   * The analysis's data a file's metrics are compared with, loaded with the first file opened
   * and kept for the others. A part that fails to load only leaves out the comparisons it is
   * needed for.
   */
  private readonly repository = resource({
    params: () => (this.fileOpened() ? this.id() : undefined),
    loader: ({ params }) => loadRepositorySources(this.facade, params),
  });

  private readonly context = computed(() =>
    this.repository.hasValue()
      ? repositoryContext(this.repository.value(), this.activeLang())
      : NO_CONTEXT,
  );

  /** Waits for the comparisons, so the metrics are not drawn twice. */
  protected readonly metrics = computed(() => {
    const details = this.details();
    if (details === undefined || this.repository.isLoading()) return undefined;
    return fileMetrics(details, this.context());
  });

  protected readonly isLoading = computed(
    () => this.fileDetails.isLoading() || this.repository.isLoading(),
  );

  protected readonly showLoading = delayedLoading(this.isLoading, this.delay, this.minDisplay);

  protected navigateUp(): void {
    const parent = this.parentNode();
    if (parent !== null) this.open(parent);
  }

  protected selectChildNode(node: CityNode): void {
    this.open(node);
  }

  protected pointerEnter(node: CityNode): void {
    this.keyboardNavigationActive.set(false);
    this.hover.enter(node.path);
  }

  protected handleListKeydown(event: KeyboardEvent): void {
    if (navigateList(event, '.repo-explorer-panel__item') === 'arrow') {
      this.keyboardNavigationActive.set(true);
    }
  }

  protected updateFilter(event: Event): void {
    this.filter.set((event.target as HTMLInputElement).value);
  }

  /** Escape clears the filter, or leaves the empty field. It is not passed on to the city. */
  protected handleFilterEscape(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    if (this.filter() === '') {
      (event.target as HTMLInputElement).blur();
    } else {
      this.filter.set('');
    }
  }

  /**
   * Opens a node from within the panel. The button that was used disappears with the list, so
   * the focus moves to the title of the opened node instead of being lost.
   */
  private open(node: CityNode): void {
    this.selectedNodePath.set(node.path);
    afterNextRender(
      { write: () => this.title()?.nativeElement.focus() },
      {
        injector: this.injector,
      },
    );
  }
}

async function loadRepositorySources(
  facade: AnalysisResultsFacade,
  analysisId: string,
): Promise<RepositorySources> {
  const [summary, leadAuthors, hotspots, codeAges] = await Promise.allSettled([
    facade.getRepositorySummary(analysisId),
    facade.getLeadAuthorsDetails(analysisId),
    facade.getHotspots(analysisId),
    facade.getCodeAgeDetails(analysisId),
  ]);
  const value = <T>(result: PromiseSettledResult<T>): T | null =>
    result.status === 'fulfilled' ? result.value : null;

  return {
    summary: value(summary),
    leadAuthors: value(leadAuthors),
    hotspots: value(hotspots),
    codeAges: value(codeAges),
  };
}
