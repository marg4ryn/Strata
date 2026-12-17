import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import { getTranslocoModule } from '@app/core/transloco';
import { ListSectionComponent } from './list-section.component';
import type { DataListItem, ListItemValueType } from './list-section.component';

const COMMITS = 'analysisResults.repositoryDetails.statistics.commits.label';
const BUGS = 'analysisResults.repositoryDetails.quality.bugs.label';

@Component({
  imports: [ListSectionComponent],
  template: `<app-list-section [items]="items()">Statistics</app-list-section>`,
})
class HostComponent {
  readonly items = signal<DataListItem[]>([]);
}

describe('ListSectionComponent', () => {
  let fixture: ComponentFixture<HostComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [getTranslocoModule()] });
    fixture = TestBed.createComponent(HostComponent);
  });

  async function render(items: DataListItem[]): Promise<HTMLElement> {
    fixture.componentInstance.items.set(items);
    fixture.detectChanges();
    await fixture.whenStable();
    return fixture.nativeElement;
  }

  /** Each row as its label and value, with whitespace collapsed. */
  function rows(element: HTMLElement): [string, string][] {
    const text = (node: Element) => node.textContent!.replace(/\s+/g, ' ').trim();
    return Array.from(element.querySelectorAll('.list-section__list > div'), (row) => [
      text(row.querySelector('dt')!),
      text(row.querySelector('dd')!),
    ]);
  }

  function value(valueType: ListItemValueType, itemValue: unknown): Promise<string> {
    return render([{ labelKey: COMMITS, value: itemValue, valueType }]).then(
      (element) => rows(element)[0][1],
    );
  }

  it('shows the title and a row with the translated label and the value of each item', async () => {
    const element = await render([
      { labelKey: COMMITS, value: 'many', valueType: 'text' },
      { labelKey: BUGS, value: 'few', valueType: 'text' },
    ]);

    expect(element.querySelector('.list-section__title')!.textContent!.trim()).toBe('Statistics');
    expect(rows(element)).toEqual([
      ['Commits', 'many'],
      ['Bugs', 'few'],
    ]);
  });

  it('shows an info tooltip only for items with a tooltip', async () => {
    const element = await render([
      { labelKey: COMMITS, tooltipKey: 'common.noData', value: 1, valueType: 'number' },
      { labelKey: BUGS, value: 1, valueType: 'number' },
    ]);

    const tooltips = Array.from(element.querySelectorAll('dt'), (dt) =>
      dt.querySelector('app-info-tooltip'),
    );
    expect(tooltips.map(Boolean)).toEqual([true, false]);
  });

  it.each<{ valueType: ListItemValueType; value: unknown; shown: string }>([
    { valueType: 'number', value: 1234.567, shown: '1,234.57' },
    { valueType: 'percent', value: 12.5, shown: '12.5%' },
  ])('formats a $valueType value', async ({ valueType, value: itemValue, shown }) => {
    expect(await value(valueType, itemValue)).toBe(shown);
  });

  it.each<{ valueType: ListItemValueType; shown: string }>([
    { valueType: 'number', shown: '0' },
    { valueType: 'percent', shown: '0%' },
  ])('shows a $valueType value of 0, not that there is no data', async ({ valueType, shown }) => {
    expect(await value(valueType, 0)).toBe(shown);
  });

  it.each([null, undefined, ''])('shows that there is no data for %j', async (itemValue) => {
    // A dash is shown, and the words are there for a screen reader.
    expect(await value('text', itemValue)).toBe('—No data');
  });
});
