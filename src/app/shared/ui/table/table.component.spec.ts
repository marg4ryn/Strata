import { Component, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { getTranslocoModule } from '@app/core/transloco';
import { TableComponent } from './table.component';
import type { TableColumn, TableRowKey, TableRows, TableSort } from './table.component';

const NAME = 0;
const COUNT = 1;
const SHARE = 2;

const COLUMNS: TableColumn[] = [
  { headerKey: 'Name', valueType: 'text', tooltipKey: 'common.loading' },
  { headerKey: 'Count', valueType: 'number' },
  { headerKey: 'Share', valueType: 'percent' },
];

const ROWS: TableRows[] = [
  [
    { value: 'Banana', valueType: 'text' },
    { value: 5, valueType: 'number' },
    { value: 50, valueType: 'percent' },
  ],
  [
    { value: 'Apple', valueType: 'text' },
    { value: 1234, valueType: 'number' },
    { value: 12.345, valueType: 'percent' },
  ],
  [
    { value: 'Cherry', valueType: 'text' },
    { value: 1, valueType: 'number' },
    { value: 90, valueType: 'percent' },
  ],
];

@Component({
  imports: [TableComponent],
  template: `
    <app-table
      [columns]="columns()"
      [rows]="rows()"
      [clickable]="clickable()"
      [compact]="compact()"
      [sortable]="sortable()"
      [initialSort]="initialSort()"
      [stickyFirstColumn]="stickyFirstColumn()"
      [(selectedRowKey)]="selected"
      [(focusedRowKey)]="focused"
      (rowClick)="clicked.push($event)"
    />
  `,
})
class HostComponent {
  readonly columns = signal(COLUMNS);
  readonly rows = signal(ROWS);
  readonly clickable = signal(false);
  readonly compact = signal(false);
  readonly sortable = signal(true);
  readonly initialSort = signal<TableSort | null>(null);
  readonly stickyFirstColumn = signal(false);
  readonly selected = signal<TableRowKey | null>(null);
  readonly focused = signal<TableRowKey | null>(null);
  readonly clicked: TableRowKey[] = [];
}

describe('TableComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
    }).compileComponents();

    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
  });

  function headers(): HTMLTableCellElement[] {
    return Array.from(fixture.nativeElement.querySelectorAll('thead th'));
  }

  function rows(): HTMLTableRowElement[] {
    return Array.from(fixture.nativeElement.querySelectorAll('tbody tr'));
  }

  function column(index: number): string[] {
    return rows().map((row) => row.cells[index].textContent!.trim());
  }

  function act(target: HTMLElement, event: Event): Event {
    target.dispatchEvent(event);
    fixture.detectChanges();
    return event;
  }

  const click = (target: HTMLElement) => act(target, new MouseEvent('click'));
  const press = (target: HTMLElement, key: string) =>
    act(target, new KeyboardEvent('keydown', { key, cancelable: true }));

  describe('rendering', () => {
    it('renders a header per column and a row per data row', () => {
      expect(headers()).toHaveLength(COLUMNS.length);
      expect(rows()).toHaveLength(ROWS.length);
    });

    it('translates header keys', () => {
      host.columns.set([{ headerKey: 'common.close', valueType: 'text' }]);
      host.rows.set([[{ value: 'x', valueType: 'text' }]]);
      fixture.detectChanges();

      expect(headers()[0].textContent).toContain('Close');
    });

    it('adds an info tooltip only to columns that define one', () => {
      expect(headers()[NAME].querySelector('app-info-tooltip')).not.toBeNull();
      expect(headers()[COUNT].querySelector('app-info-tooltip')).toBeNull();
    });

    it('shows text as-is and formats numbers and percents', () => {
      expect(column(NAME)).toEqual(['Banana', 'Apple', 'Cherry']);
      expect(column(COUNT)).toEqual(['5', '1,234', '1']);
      expect(column(SHARE)).toEqual(['50%', '12.35%', '90%']);
    });

    it('aligns numeric cells differently from text cells', () => {
      const [first] = rows();

      expect(first.cells[NAME].classList).not.toContain('table__cell--numeric');
      expect(first.cells[COUNT].classList).toContain('table__cell--numeric');
      expect(first.cells[SHARE].classList).toContain('table__cell--numeric');
    });

    it('renders a row without cells', () => {
      host.rows.set([[]]);
      fixture.detectChanges();

      expect(rows()).toHaveLength(1);
      expect(rows()[0].cells).toHaveLength(0);
    });

    it('keeps the first column in view only when asked', () => {
      const table = () => fixture.nativeElement.querySelector('table') as HTMLTableElement;
      expect(table().classList).not.toContain('table--sticky-first-column');

      host.stickyFirstColumn.set(true);
      fixture.detectChanges();

      expect(table().classList).toContain('table--sticky-first-column');
    });

    it('switches to the compact layout', () => {
      host.compact.set(true);
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('table').classList).toContain('table--compact');
    });
  });

  describe('sorting', () => {
    it('keeps the input order and marks no column as sorted initially', () => {
      expect(column(NAME)).toEqual(['Banana', 'Apple', 'Cherry']);
      expect(headers().map((header) => header.getAttribute('aria-sort'))).toEqual([
        'none',
        'none',
        'none',
      ]);
    });

    it('starts sorted as asked, with the column marked', () => {
      host.initialSort.set({ columnIndex: COUNT, direction: 'desc' });
      fixture.detectChanges();

      expect(column(COUNT)).toEqual(['1,234', '5', '1']);
      expect(headers()[COUNT].getAttribute('aria-sort')).toBe('descending');
      expect(headers()[COUNT].querySelector('.table__sort-icon')).not.toBeNull();
    });

    it('lets the starting order be changed like any other', () => {
      host.initialSort.set({ columnIndex: COUNT, direction: 'desc' });
      fixture.detectChanges();

      click(headers()[COUNT]);
      expect(column(COUNT)).toEqual(['1', '5', '1,234']);

      click(headers()[NAME]);
      expect(column(NAME)).toEqual(['Cherry', 'Banana', 'Apple']);
    });

    it('makes headers keyboard-focusable', () => {
      expect(headers().every((header) => header.tabIndex === 0)).toBe(true);
    });

    it('sorts descending on the first click and toggles direction on further clicks', () => {
      click(headers()[COUNT]);
      expect(column(COUNT)).toEqual(['1,234', '5', '1']);
      expect(headers()[COUNT].getAttribute('aria-sort')).toBe('descending');

      click(headers()[COUNT]);
      expect(column(COUNT)).toEqual(['1', '5', '1,234']);
      expect(headers()[COUNT].getAttribute('aria-sort')).toBe('ascending');

      click(headers()[COUNT]);
      expect(column(COUNT)).toEqual(['1,234', '5', '1']);
    });

    it('shows a sort indicator only on the sorted column', () => {
      click(headers()[COUNT]);

      expect(headers()[NAME].querySelector('.table__sort-icon')).toBeNull();
      const icon = headers()[COUNT].querySelector('.table__sort-icon')!;
      expect(icon.classList).toContain('table__sort-icon--desc');

      click(headers()[COUNT]);
      expect(icon.classList).not.toContain('table__sort-icon--desc');
    });

    it('sorts text columns alphabetically', () => {
      click(headers()[NAME]);

      expect(column(NAME)).toEqual(['Cherry', 'Banana', 'Apple']);
    });

    it('sorts percent columns numerically', () => {
      click(headers()[SHARE]);

      expect(column(SHARE)).toEqual(['90%', '50%', '12.35%']);
    });

    it('restarts in descending order when switching to another column', () => {
      click(headers()[COUNT]);
      click(headers()[COUNT]);
      click(headers()[NAME]);

      expect(headers()[COUNT].getAttribute('aria-sort')).toBe('none');
      expect(headers()[NAME].getAttribute('aria-sort')).toBe('descending');
    });

    it('sorts with Enter and Space, preventing the page scroll on Space', () => {
      press(headers()[COUNT], 'Enter');
      expect(headers()[COUNT].getAttribute('aria-sort')).toBe('descending');

      const space = press(headers()[COUNT], ' ');
      expect(headers()[COUNT].getAttribute('aria-sort')).toBe('ascending');
      expect(space.defaultPrevented).toBe(true);
    });

    it('ignores sorting requests when not sortable', () => {
      host.sortable.set(false);
      fixture.detectChanges();

      click(headers()[COUNT]);
      press(headers()[COUNT], 'Enter');

      expect(headers()[COUNT].hasAttribute('tabindex')).toBe(false);
      expect(headers()[COUNT].getAttribute('aria-sort')).toBe('none');
      expect(column(COUNT)).toEqual(['5', '1,234', '1']);
    });
  });

  describe('when rows are clickable', () => {
    beforeEach(() => {
      host.clickable.set(true);
      fixture.detectChanges();
    });

    it('exposes rows as focusable buttons', () => {
      expect(rows()[0].tabIndex).toBe(0);
      expect(rows()[0].getAttribute('role')).toBe('button');
    });

    it('highlights the hovered row and reports it by its first cell', () => {
      act(rows()[0], new MouseEvent('mouseenter'));
      expect(host.focused()).toBe('Banana');
      expect(rows()[0].classList).toContain('table__row--focused');

      act(rows()[0], new MouseEvent('mouseleave'));
      expect(host.focused()).toBeNull();
      expect(rows()[0].classList).not.toContain('table__row--focused');
    });

    it('highlights the keyboard-focused row', () => {
      act(rows()[1], new FocusEvent('focus'));
      expect(host.focused()).toBe('Apple');

      act(rows()[1], new FocusEvent('blur'));
      expect(host.focused()).toBeNull();
    });

    it('selects a row on click and deselects it on a second click', () => {
      click(rows()[0]);
      expect(host.selected()).toBe('Banana');
      expect(rows()[0].classList).toContain('table__row--selected');

      click(rows()[0]);
      expect(host.selected()).toBeNull();
    });

    it('reports every click on a row, and Enter and Space on it', () => {
      click(rows()[0]);
      click(rows()[0]);
      press(rows()[1], 'Enter');
      press(rows()[2], ' ');

      expect(host.clicked).toEqual(['Banana', 'Banana', 'Apple', 'Cherry']);
    });

    it('moves the selection to another clicked row', () => {
      click(rows()[0]);
      click(rows()[2]);

      expect(host.selected()).toBe('Cherry');
      expect(rows()[0].classList).not.toContain('table__row--selected');
    });

    it('selects with Enter and Space, preventing the page scroll on Space', () => {
      press(rows()[0], 'Enter');
      expect(host.selected()).toBe('Banana');

      const space = press(rows()[1], ' ');
      expect(host.selected()).toBe('Apple');
      expect(space.defaultPrevented).toBe(true);
    });

    it('reflects a selection made by the parent', () => {
      host.selected.set('Cherry');
      fixture.detectChanges();

      expect(rows()[2].classList).toContain('table__row--selected');
    });

    it('keeps the selection attached to the same row after sorting', () => {
      click(rows()[0]);
      click(headers()[NAME]);

      const selected = rows().find((row) => row.classList.contains('table__row--selected'))!;
      expect(selected.cells[NAME].textContent!.trim()).toBe('Banana');
    });

    describe('scrolling to the selected row', () => {
      const HEADER_HEIGHT = 20;
      const ROW_HEIGHT = 40;
      const VISIBLE_HEIGHT = 100;

      let scrolls: ScrollToOptions[];

      /**
       * jsdom has no layout, so this lays out the table: the header and then the rows, one under
       * another, moved up by how far the table is scrolled.
       */
      function layOut(scrollTop: number): void {
        const table: HTMLElement = fixture.nativeElement.querySelector('app-table');
        const box = (top: number, height: number) =>
          ({ top, bottom: top + height, height }) as DOMRect;

        Object.defineProperties(table, {
          clientHeight: { configurable: true, value: VISIBLE_HEIGHT },
          scrollTop: { configurable: true, value: scrollTop },
        });
        vi.spyOn(table, 'getBoundingClientRect').mockReturnValue(box(0, VISIBLE_HEIGHT));
        vi.spyOn(table.querySelector('thead')!, 'getBoundingClientRect').mockReturnValue(
          box(0, HEADER_HEIGHT),
        );
        rows().forEach((row, index) =>
          vi
            .spyOn(row, 'getBoundingClientRect')
            .mockReturnValue(box(HEADER_HEIGHT + index * ROW_HEIGHT - scrollTop, ROW_HEIGHT)),
        );
      }

      function selectElsewhere(key: TableRowKey | null): void {
        host.selected.set(key);
        fixture.detectChanges();
      }

      beforeEach(() => {
        scrolls = [];
        vi.spyOn(Element.prototype, 'scrollTo').mockImplementation(function (
          options?: ScrollToOptions | number,
        ) {
          scrolls.push(options as ScrollToOptions);
        });
      });

      afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
      });

      it('scrolls down just enough to show a row below the visible part', () => {
        layOut(0);
        selectElsewhere('Cherry');

        // Cherry ends at 20 + 3 * 40 = 140, so 40 below the visible 100.
        expect(scrolls).toEqual([{ top: 40, behavior: 'smooth' }]);
      });

      it('scrolls up so a row above stands just below the header, not under it', () => {
        layOut(50);
        selectElsewhere('Banana');

        expect(scrolls).toEqual([{ top: 0, behavior: 'smooth' }]);
      });

      it('jumps instead of gliding when the user prefers less motion', () => {
        vi.stubGlobal('matchMedia', (query: string) => ({
          matches: query === '(prefers-reduced-motion: reduce)',
        }));
        layOut(0);
        selectElsewhere('Cherry');

        expect(scrolls).toEqual([{ top: 40, behavior: 'auto' }]);
      });

      it('does not scroll for a visible row, a row not in the table or no selection', () => {
        layOut(0);
        selectElsewhere('Apple');
        selectElsewhere('Durian');
        selectElsewhere(null);

        expect(scrolls).toEqual([]);
      });
    });
  });

  describe('when rows are not clickable', () => {
    it('does not expose rows as interactive', () => {
      expect(rows()[0].hasAttribute('tabindex')).toBe(false);
      expect(rows()[0].hasAttribute('role')).toBe(false);
    });

    it('ignores hover, focus, clicks and keys', () => {
      act(rows()[0], new MouseEvent('mouseenter'));
      act(rows()[0], new FocusEvent('focus'));
      click(rows()[0]);
      press(rows()[0], 'Enter');

      expect(host.focused()).toBeNull();
      expect(host.selected()).toBeNull();
      expect(host.clicked).toEqual([]);
    });
  });
});
