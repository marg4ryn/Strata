import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import { TableComponent } from '@app/shared/ui';
import type { TableColumn, TableRowKey, TableRows, TableSort } from '@app/shared/ui';
import { DataSectionComponent } from '../data-section/data-section.component';

export type { TableColumn, TableRowKey, TableRows, TableSort };

@Component({
  imports: [DataSectionComponent, TableComponent, TranslocoPipe],
  selector: 'app-table-section',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './table-section.component.scss',
  templateUrl: './table-section.component.html',
})
export class TableSectionComponent {
  columns = input.required<TableColumn[]>();
  rows = input.required<TableRows[]>();
  initialSort = input<TableSort | null>(null);
  /** Whether a row can be clicked, as a link to more about it. */
  clickable = input(false);
  /** A row clicked, by its first cell. */
  readonly rowClick = output<TableRowKey>();
}
