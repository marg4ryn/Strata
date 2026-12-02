import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { OverlayContainer } from '@angular/cdk/overlay';
import { Chart } from 'chart.js';

import { getTranslocoModule } from '@app/core/transloco';
import { provideAnalysisCharts } from '../../charts/charts.providers';
import { LineChartSectionComponent } from './line-chart-section.component';
import type {
  ChartAggregationMode,
  ChartSeries,
} from '../../../utils/aggregation/aggregation.utils';

/** Two points in the week of January 1st and one in the week of January 8th. */
const COMMITS: ChartSeries = {
  legendLabelKey: 'analysisResults.charts.commits.commits.legend',
  tooltipLabelKey: 'analysisResults.charts.commits.commits.tooltip',
  color: '#ff0000',
  points: [
    { date: '2024-01-01', value: 1 },
    { date: '2024-01-03', value: 2 },
    { date: '2024-01-10', value: 4 },
  ],
};

@Component({
  imports: [LineChartSectionComponent],
  template: `<app-line-chart-section [series]="series()" [modes]="modes()">
    Commits
  </app-line-chart-section>`,
})
class HostComponent {
  readonly series = signal<ChartSeries[]>([COMMITS]);
  readonly modes = signal<ChartAggregationMode[]>(['sum']);
}

/** Each test that shows a chart draws it with Chart.js, which is slow, so there are few. */
describe('LineChartSectionComponent', () => {
  let fixture: ComponentFixture<HostComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
      providers: [provideAnalysisCharts()],
    });
    fixture = TestBed.createComponent(HostComponent);
  });

  async function render(): Promise<HTMLElement> {
    fixture.detectChanges();
    await fixture.whenStable();
    return fixture.nativeElement;
  }

  function chart(): Chart {
    return Chart.getChart(fixture.nativeElement.querySelector('canvas'))!;
  }

  function dropdown(): HTMLButtonElement {
    return fixture.nativeElement.querySelector('.dropdown__trigger');
  }

  async function choosePeriod(label: string): Promise<void> {
    dropdown().click();
    await render();
    const overlay = TestBed.inject(OverlayContainer).getContainerElement();
    const options = Array.from(overlay.querySelectorAll<HTMLElement>('.dropdown__option'));
    expect(options.map((option) => option.textContent!.trim())).toEqual([
      'Day',
      'Week',
      'Two weeks',
      'Month',
    ]);
    options.find((option) => option.textContent!.trim() === label)!.click();
    await render();
  }

  it('shows the title and a chart of the series by week', async () => {
    const element = await render();

    expect(element.querySelector('.line-chart-section__title')!.textContent!.trim()).toBe(
      'Commits',
    );
    expect(dropdown().textContent!.trim()).toBe('Week');
    expect(chart().data.labels).toEqual(['January 01', 'January 08']);
    expect(chart().data.datasets[0].data).toEqual([3, 4]);
  });

  it('shows the chart by the period chosen in the dropdown', async () => {
    await render();

    await choosePeriod('Month');

    expect(dropdown().textContent!.trim()).toBe('Month');
    expect(chart().data.labels).toEqual(['January 2024']);
    expect(chart().data.datasets[0].data).toEqual([7]);
  });

  it('aggregates the series with their modes', async () => {
    fixture.componentInstance.modes.set(['max']);
    await render();

    expect(chart().data.datasets[0].data).toEqual([2, 4]);
  });

  it.each([
    { case: 'no series', series: [] },
    { case: 'series without points', series: [{ ...COMMITS, points: [] }] },
  ])(
    'shows that there is no data instead of the chart and the dropdown for $case',
    async ({ series }) => {
      fixture.componentInstance.series.set(series);
      const element = await render();

      expect(element.querySelector('.line-chart-section__no-data')!.textContent!.trim()).toBe(
        'No data to display',
      );
      expect(element.querySelector('canvas')).toBeNull();
      expect(dropdown()).toBeNull();
    },
  );
});
