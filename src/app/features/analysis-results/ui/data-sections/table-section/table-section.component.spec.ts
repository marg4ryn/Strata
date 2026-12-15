import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import { getTranslocoModule } from '@app/core/transloco';
import { TableSectionComponent } from './table-section.component';
import type { TableColumn, TableRowKey, TableRows } from './table-section.component';

const COLUMNS: TableColumn[] = [
  { headerKey: 'analysisResults.repositoryDetails.statistics.commits.label', valueType: 'text' },
  { headerKey: 'analysisResults.repositoryDetails.quality.bugs.label', valueType: 'number' },
];

const ROWS: TableRows[] = [
  [
    { value: 'main.ts', valueType: 'text' },
    { value: 1234, valueType: 'number' },
  ],
];

@Component({
  imports: [TableSectionComponent],
  template: `<app-table-section
    [columns]="columns()"
    [rows]="rows()"
    [clickable]="clickable()"
    (rowClick)="clicked.push($event)"
    >Files</app-table-section
  >`,
})
class HostComponent {
  readonly columns = signal(COLUMNS);
  readonly rows = signal(ROWS);
  readonly clickable = signal(false);
  readonly clicked: TableRowKey[] = [];
}

describe('TableSectionComponent', () => {
  let fixture: ComponentFixture<HostComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [getTranslocoModule()] });
    fixture = TestBed.createComponent(HostComponent);
  });

  async function render(): Promise<HTMLElement> {
    fixture.detectChanges();
    await fixture.whenStable();
    return fixture.nativeElement;
  }

  function texts(element: HTMLElement, selector: string): string[] {
    return Array.from(element.querySelectorAll(selector), (node) => node.textContent!.trim());
  }

  it('shows the title and a scrollable table of the rows', async () => {
    const element = await render();

    expect(element.querySelector('.table-section__title')!.textContent!.trim()).toBe('Files');
    expect(texts(element, '.table-section__scroll th')).toEqual(['Commits', 'Bugs']);
    expect(texts(element, '.table-section__scroll td')).toEqual(['main.ts', '1,234']);
  });

  it('keeps the first column in view when the table scrolls sideways', async () => {
    const element = await render();

    expect(element.querySelector('table')!.classList).toContain('table--sticky-first-column');
  });

  it('reports a clicked row only when the rows are clickable', async () => {
    let element = await render();
    element.querySelector<HTMLElement>('tbody tr')!.click();
    expect(fixture.componentInstance.clicked).toEqual([]);

    fixture.componentInstance.clickable.set(true);
    element = await render();
    element.querySelector<HTMLElement>('tbody tr')!.click();
    expect(fixture.componentInstance.clicked).toEqual(['main.ts']);
  });

  it('shows that there is no data instead of a table without columns', async () => {
    fixture.componentInstance.columns.set([]);
    fixture.componentInstance.rows.set([]);
    const element = await render();

    expect(element.querySelector('table')).toBeNull();
    expect(element.querySelector('.table-section__no-data')!.textContent!.trim()).toBe(
      'No data to display',
    );
  });
});
