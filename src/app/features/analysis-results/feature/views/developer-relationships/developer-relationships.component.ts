import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { BreakpointObserver } from '@angular/cdk/layout';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { marker } from '@jsverse/transloco-keys-manager/marker';

import { TableComponent } from '@app/shared/ui';
import type { TableColumn, TableRows, TableSort } from '@app/shared/ui';
import { pageResource } from '../../../utils/page-resource/page-resource.utils';
import { ResourcePageComponent } from '../../../ui/resource/resource-page/resource-page.component';
import { AnalysisResultsFacade } from '../../../analysis-results.facade';
import { ChordDiagramComponent } from '../../../ui/charts/chord-diagram/chord-diagram.component';
import { SplitPaneComponent } from '../../../ui/split-pane/split-pane.component';
import { PanelSectionComponent } from '../../../ui/panel-section/panel-section.component';
import { OverlayModule } from '@angular/cdk/overlay';
import { map } from 'rxjs';
import {
  countLeadAuthors,
  developerColors,
} from '../../../utils/developer-colors/developer-colors.utils';

/**
 * What a click may land on without clearing the selected author: the authors themselves, in the
 * tables and in the diagram, and the controls of the page, such as the sorting of a table or the
 * handles of the column.
 */
const KEEPS_SELECTION =
  'button, a, input, select, th, [role="button"], [role="separator"], .arc, .chord';

/** Must match the narrow-screen media query in the stylesheet. */
const NARROW_SCREEN = '(max-width: 600px)';

@Component({
  selector: 'app-developer-relationships',
  imports: [
    ResourcePageComponent,
    ChordDiagramComponent,
    TranslocoPipe,
    TableComponent,
    OverlayModule,
    SplitPaneComponent,
    PanelSectionComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(click)': 'clearSelectionOnClickOutside($event)' },
  styleUrl: './developer-relationships.component.scss',
  templateUrl: './developer-relationships.component.html',
})
export class DeveloperRelationshipsComponent {
  private readonly facade = inject(AnalysisResultsFacade);
  private readonly transloco = inject(TranslocoService);
  private readonly breakpointObserver = inject(BreakpointObserver);

  protected readonly AUTHORS_TITLE_KEY = marker(
    'analysisResults.developerRelationships.developers.title',
  );
  protected readonly RELATED_AUTHORS_TITLE_KEY = marker(
    'analysisResults.developerRelationships.relatedDevelopers.title',
  );
  protected readonly AUTHORS_INFO_KEY = marker(
    'analysisResults.developerRelationships.developers.tooltip',
  );
  protected readonly RELATED_AUTHORS_INFO_KEY = marker(
    'analysisResults.developerRelationships.relatedDevelopers.tooltip',
  );

  /** On narrow screens the lists stand under the diagram. */
  protected readonly isNarrowScreen = toSignal(
    this.breakpointObserver.observe(NARROW_SCREEN).pipe(map(({ matches }) => matches)),
    { requireSync: true },
  );

  id = input.required<string>();

  hoveredAuthor = signal<string | null>(null);
  selectedAuthor = signal<string | null>(null);

  readonly developerColumns: TableColumn[] = [
    {
      headerKey: marker('analysisResults.developerRelationships.developers.name.label'),
      valueType: 'text',
    },
    {
      headerKey: marker('analysisResults.developerRelationships.developers.coupledAuthors.label'),
      tooltipKey: marker(
        'analysisResults.developerRelationships.developers.coupledAuthors.tooltip',
      ),
      valueType: 'number',
    },
    {
      headerKey: marker('analysisResults.developerRelationships.developers.totalChanges.label'),
      tooltipKey: marker('analysisResults.developerRelationships.developers.totalChanges.tooltip'),
      valueType: 'number',
    },
    {
      headerKey: marker('analysisResults.developerRelationships.developers.filesChanged.label'),
      tooltipKey: marker('analysisResults.developerRelationships.developers.filesChanged.tooltip'),
      valueType: 'number',
    },
  ];

  /** The authors with the most relationships come first. */
  protected readonly AUTHORS_SORT: TableSort = { columnIndex: 1, direction: 'desc' };

  readonly relatedDeveloperColumns: TableColumn[] = [
    {
      headerKey: marker('analysisResults.developerRelationships.relatedDevelopers.name.label'),
      valueType: 'text',
    },
    {
      headerKey: marker(
        'analysisResults.developerRelationships.relatedDevelopers.percentage.label',
      ),
      tooltipKey: marker(
        'analysisResults.developerRelationships.relatedDevelopers.percentage.tooltip',
      ),
      valueType: 'percent',
    },
    {
      headerKey: marker(
        'analysisResults.developerRelationships.relatedDevelopers.sharedChanges.label',
      ),
      tooltipKey: marker(
        'analysisResults.developerRelationships.relatedDevelopers.sharedChanges.tooltip',
      ),
      valueType: 'number',
    },
    {
      headerKey: marker(
        'analysisResults.developerRelationships.relatedDevelopers.sharedFilesChanged.label',
      ),
      tooltipKey: marker(
        'analysisResults.developerRelationships.relatedDevelopers.sharedFilesChanged.tooltip',
      ),
      valueType: 'number',
    },
  ];

  /** The lead authors give each developer the same color as in the Code City. */
  /** A click beside every author clears the selection. */
  protected clearSelectionOnClickOutside(event: MouseEvent): void {
    if ((event.target as Element | null)?.closest(KEEPS_SELECTION)) return;
    this.selectedAuthor.set(null);
  }

  resource = pageResource(
    async () => {
      const [relationships, leadAuthors] = await Promise.all([
        this.facade.getDeveloperRelationships(this.id()),
        this.facade.getLeadAuthorsDetails(this.id()),
      ]);
      return { relationships, leadAuthors };
    },
    () => this.id(),
  );

  private readonly activeLang = toSignal(this.transloco.langChanges$, {
    initialValue: this.transloco.getActiveLang(),
  });

  /** Only the page content reads this, and the page shows it once the relationships are loaded. */
  authors = computed(() => this.resource.value()!.relationships);

  colors = computed(() =>
    developerColors(countLeadAuthors(this.resource.value()!.leadAuthors), this.activeLang()),
  );

  authorRows = computed<TableRows[]>(() =>
    this.authors().map((author) => [
      { value: author.name, valueType: 'text' },
      { value: author.coupledAuthors.length, valueType: 'number' },
      { value: author.totalChanges, valueType: 'number' },
      { value: author.filesChanged, valueType: 'number' },
    ]),
  );

  relatedAuthors = computed(() => {
    const author = this.authors().find((item) => item.name === this.selectedAuthor());
    return author?.coupledAuthors ?? [];
  });

  relatedAuthorRows = computed<TableRows[]>(() =>
    this.relatedAuthors().map((author) => [
      { value: author.name, valueType: 'text' },
      // Shown in whole percents.
      { value: Math.round(author.percentage), valueType: 'percent' },
      { value: author.sharedChanges, valueType: 'number' },
      { value: author.sharedFilesChanged, valueType: 'number' },
    ]),
  );
}
