import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  linkedSignal,
  model,
  output,
} from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import { InfoTooltipComponent } from '../info-tooltip/info-tooltip.component';
import { LocalizedNumberPipe } from '..';

export type TableItemValueType = 'text' | 'number' | 'percent';

export interface TableColumn {
  headerKey: string;
  tooltipKey?: string;
  valueType: TableItemValueType;
}

export type TableRow =
  | { value: string; valueType: 'text' }
  | { value: number; valueType: 'number' }
  | { value: number; valueType: 'percent' };

export type TableRows = TableRow[];

export type TableRowKey = string | number;

export type SortDirection = 'asc' | 'desc';

export interface TableSort {
  columnIndex: number;
  direction: SortDirection;
}

@Component({
  selector: 'app-table',
  imports: [InfoTooltipComponent, LocalizedNumberPipe, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './table.component.scss',
  templateUrl: './table.component.html',
})
export class TableComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  columns = input.required<TableColumn[]>();
  rows = input.required<TableRows[]>();
  clickable = input<boolean>(false);
  compact = input<boolean>(false);
  sortable = input<boolean>(true);
  initialSort = input<TableSort | null>(null);
  stickyFirstColumn = input<boolean>(false);

  selectedRowKey = model<TableRowKey | null>(null);
  focusedRowKey = model<TableRowKey | null>(null);
  /** A clickable row clicked, or chosen with Enter or Space, by its first cell. */
  readonly rowClick = output<TableRowKey>();

  sortColumnIndex = linkedSignal<number | null>(() => this.initialSort()?.columnIndex ?? null);
  sortDirection = linkedSignal<SortDirection>(() => this.initialSort()?.direction ?? 'desc');

  constructor() {
    // A row selected elsewhere, such as in a chart, is brought into view. Sorting does not scroll.
    afterRenderEffect(() => {
      const key = this.selectedRowKey();
      this.rows();
      if (key === null) return;
      this.scrollToRow(key);
    });
  }

  /**
   * Scrolls the table itself, and only as far as needed, so the row is visible below the sticky
   * header. Scrolling the row into view would hide it under the header and could scroll the page.
   */
  private scrollToRow(key: TableRowKey): void {
    const table = this.host.nativeElement;
    const row = Array.from(table.querySelectorAll<HTMLElement>('tbody tr')).find(
      (element) => element.dataset['key'] === String(key),
    );
    if (!row) return;

    const view = table.getBoundingClientRect();
    const headerHeight = table.querySelector('thead')?.getBoundingClientRect().height ?? 0;
    const visibleTop = view.top + table.clientTop + headerHeight;
    const visibleBottom = view.top + table.clientTop + table.clientHeight;
    const box = row.getBoundingClientRect();

    let offset = 0;
    if (box.top < visibleTop) offset = box.top - visibleTop;
    else if (box.bottom > visibleBottom) offset = box.bottom - visibleBottom;
    if (offset === 0) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    table.scrollTo({ top: table.scrollTop + offset, behavior: reduceMotion ? 'auto' : 'smooth' });
  }

  sortedRows = computed(() => {
    const colIndex = this.sortColumnIndex();
    const direction = this.sortDirection();
    const rows = this.rows();

    if (colIndex === null) return rows;

    return [...rows].sort((a, b) => {
      const cellA = a[colIndex];
      const cellB = b[colIndex];
      const factor = direction === 'asc' ? 1 : -1;

      if (cellA.valueType === 'number' && cellB.valueType === 'number') {
        return (cellA.value - cellB.value) * factor;
      }

      if (cellA.valueType === 'percent' && cellB.valueType === 'percent') {
        return (cellA.value - cellB.value) * factor;
      }

      return String(cellA.value).localeCompare(String(cellB.value)) * factor;
    });
  });

  onSortColumn(colIndex: number): void {
    if (!this.sortable()) return;

    if (this.sortColumnIndex() === colIndex) {
      this.sortDirection.set(this.sortDirection() === 'asc' ? 'desc' : 'asc');
    } else {
      this.sortColumnIndex.set(colIndex);
      this.sortDirection.set('desc');
    }
  }

  rowKey(row: TableRows): TableRowKey {
    return row[0]?.value ?? '';
  }

  setFocusedRow(row: TableRows | null): void {
    if (this.clickable()) {
      this.focusedRowKey.set(row ? this.rowKey(row) : null);
    }
  }

  selectRow(row: TableRows): void {
    if (this.clickable()) {
      const key = this.rowKey(row);
      this.selectedRowKey.set(this.selectedRowKey() === key ? null : key);
      this.rowClick.emit(key);
    }
  }
}
