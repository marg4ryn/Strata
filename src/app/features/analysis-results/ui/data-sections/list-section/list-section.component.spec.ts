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

  it.each<{ valueType: ListItemValueType; value: unknown; shown: string | RegExp }>([
    { valueType: 'number', value: 1234.567, shown: '1,234.57' },
    { valueType: 'percent', value: 12.5, shown: '12.5%' },
    { valueType: 'date', value: '2024-01-01', shown: 'Jan 1, 2024' },
    { valueType: 'dateTime', value: '2026-09-12T10:10:10', shown: /^Sep 12, 2026, 10:10:10\sAM$/ },
    {
      valueType: 'dateRange',
      value: { start: '2024-01-01', end: '2024-01-31' },
      shown: 'Jan 1, 2024 – Jan 31, 2024',
    },
    { valueType: 'duration', value: 3720, shown: '1h 2m' },
  ])('formats a $valueType value', async ({ valueType, value: itemValue, shown }) => {
    const text = await value(valueType, itemValue);

    if (shown instanceof RegExp) {
      expect(text).toMatch(shown);
    } else {
      expect(text).toBe(shown);
    }
  });

  it.each<{ valueType: ListItemValueType; shown: string }>([
    { valueType: 'number', shown: '0' },
    { valueType: 'percent', shown: '0%' },
    { valueType: 'duration', shown: '0s' },
  ])('shows a $valueType value of 0, not that there is no data', async ({ valueType, shown }) => {
    expect(await value(valueType, 0)).toBe(shown);
  });

  it.each([null, undefined, ''])('shows that there is no data for %j', async (itemValue) => {
    expect(await value('text', itemValue)).toBe('No data to display');
  });

  it('puts the value of a stacked item under its label and the others beside it', async () => {
    const element = await render([
      { labelKey: COMMITS, value: '65f1c0d2a4b3e9f8c7d6e5f4', valueType: 'text', stacked: true },
      { labelKey: BUGS, value: 3, valueType: 'number' },
    ]);

    const [stacked, beside] = Array.from(element.querySelectorAll('.list-section__list > div'));
    expect(stacked.classList).toContain('list-section__row--stacked');
    expect(beside.classList).not.toContain('list-section__row--stacked');
  });
});
