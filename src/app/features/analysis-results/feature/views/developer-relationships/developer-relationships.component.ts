import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { marker } from '@jsverse/transloco-keys-manager/marker';

import { TableComponent, InfoTooltipComponent } from '@app/shared/ui';
import type { TableColumn, TableRows } from '@app/shared/ui';
import { pageResource } from '../../../utils/page-resource/page-resource.utils';
import { ResourcePageComponent } from '../../../ui/resource/resource-page/resource-page.component';
import { AnalysisResultsFacade } from '../../../analysis-results.facade';
import { ChordDiagramComponent } from '../../../ui/charts/chord-diagram/chord-diagram.component';
import { OverlayModule } from '@angular/cdk/overlay';

@Component({
  selector: 'app-developer-relationships',
  imports: [
    ResourcePageComponent,
    ChordDiagramComponent,
    TranslocoPipe,
    TableComponent,
    OverlayModule,
    InfoTooltipComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './developer-relationships.component.scss',
  templateUrl: './developer-relationships.component.html',
})
export class DeveloperRelationshipsComponent {
  private readonly facade = inject(AnalysisResultsFacade);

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

  resource = pageResource(
    () => this.facade.getDeveloperRelationships(this.id()),
    () => this.id(),
  );

  /** Only the page content reads this, and the page shows it once the relationships are loaded. */
  authors = computed(() => this.resource.value()!);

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
      { value: author.percentage, valueType: 'percent' },
      { value: author.sharedChanges, valueType: 'number' },
      { value: author.sharedFilesChanged, valueType: 'number' },
    ]),
  );
}
