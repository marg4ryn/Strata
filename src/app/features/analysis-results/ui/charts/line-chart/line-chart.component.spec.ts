import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { TranslocoService } from '@jsverse/transloco';
import { Chart } from 'chart.js';
import type { ChartConfiguration, TooltipItem } from 'chart.js';

import { getTranslocoModule } from '@app/core/transloco';
import { provideAnalysisCharts } from '../charts.providers';
import { LineChartComponent } from './line-chart.component';
import type {
  ChartAggregationMode,
  ChartAggregationPeriod,
  ChartSeries,
} from '../../../utils/aggregation/aggregation.utils';

const UNIQUE: ChartSeries = {
  legendLabelKey: 'analysisResults.charts.authors.unique.legend',
  tooltipLabelKey: 'analysisResults.charts.authors.unique.tooltip',
  color: '#ff0000',
  points: [
    { date: '2024-01-01', value: 10 },
    { date: '2024-01-02', value: 20 },
  ],
};

const ACTIVE: ChartSeries = {
  legendLabelKey: 'analysisResults.charts.authors.active.legend',
  tooltipLabelKey: 'analysisResults.charts.authors.active.tooltip',
  color: '#00ff00',
  points: [{ date: '2024-01-02', value: 5 }],
};

/**
 * Drawing a Chart.js chart takes most of the time of a test, so most tests read the chart
 * configuration without rendering. The tests under 'rendering' draw the chart.
 */
describe('LineChartComponent', () => {
  let fixture: ComponentFixture<LineChartComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
      providers: [provideAnalysisCharts()],
    });
  });

  function create(
    series: ChartSeries[],
    period: ChartAggregationPeriod = 'day',
    modes?: ChartAggregationMode[],
  ): LineChartComponent {
    fixture = TestBed.createComponent(LineChartComponent);
    fixture.componentRef.setInput('series', series);
    fixture.componentRef.setInput('period', period);
    if (modes) fixture.componentRef.setInput('modes', modes);
    return fixture.componentInstance;
  }

  function data(chart: LineChartComponent) {
    return chart.chartData()!.datasets.map((dataset) => dataset.data);
  }

  function tooltipLabel(chart: LineChartComponent, y: number | null): string {
    const label = chart.chartOptions()!.plugins!.tooltip!.callbacks!.label!;
    return label.call(
      {} as never,
      { dataset: { label: 'Unique authors' }, parsed: { y } } as TooltipItem<'line'>,
    ) as string;
  }

  it('puts the buckets of all series on one sorted axis, with 0 where a series has none', () => {
    const chart = create([ACTIVE, UNIQUE]);

    expect(chart.chartData()!.labels).toEqual(['January 01', 'January 02']);
    expect(data(chart)).toEqual([
      [0, 5],
      [10, 20],
    ]);
  });

  it('names and colors each line after its series', () => {
    const chart = create([UNIQUE]);

    expect(chart.chartData()!.datasets[0]).toMatchObject({
      label: 'Unique authors',
      borderColor: '#ff0000',
      backgroundColor: '#ff0000',
    });
  });

  it('aggregates the points by the period', () => {
    const chart = create([UNIQUE, ACTIVE], 'month');

    expect(chart.chartData()!.labels).toEqual(['January 2024']);
    expect(data(chart)).toEqual([[30], [5]]);
  });

  it('aggregates each series with its own mode', () => {
    const chart = create([UNIQUE, ACTIVE], 'month', ['max', 'sum']);

    expect(data(chart)).toEqual([[20], [5]]);
  });

  it('widens the chart by 15px per bucket, to at least 350px', () => {
    const daily = (days: number): ChartSeries => ({
      ...UNIQUE,
      points: Array.from({ length: days }, (_, i) => ({
        date: `2024-01-${String(i + 1).padStart(2, '0')}`,
        value: 1,
      })),
    });

    expect(create([]).chartWidth()).toBe(350);
    expect(create([daily(23)]).chartWidth()).toBe(350);
    expect(create([daily(30)]).chartWidth()).toBe(450);
  });

  it('shows the value in the tooltip as a localized number', () => {
    expect(tooltipLabel(create([UNIQUE]), 1234)).toBe(' Unique authors: 1,234');
  });

  it('follows the active language', () => {
    const chart = create([UNIQUE], 'month');

    TestBed.inject(TranslocoService).setActiveLang('pl');

    expect(chart.chartData()!.labels).toEqual(['styczeń 2024']);
    expect(chart.chartData()!.datasets[0].label).toBe('Unikalni autorzy');
    expect(chart.chartOptions()!.locale).toBe('pl');
    expect(tooltipLabel(chart, 1234)).toBe(' Unique authors: 1234');
  });

  describe('rendering', () => {
    async function render(series: ChartSeries[]): Promise<HTMLElement> {
      create(series);
      fixture.detectChanges();
      await fixture.whenStable();
      return fixture.nativeElement;
    }

    it('draws a line chart from the chart data, without the Chart.js legend', async () => {
      const element = await render([UNIQUE, ACTIVE]);

      const chart = Chart.getChart(element.querySelector('canvas')!)!;
      expect((chart.config as ChartConfiguration).type).toBe('line');
      expect(chart.data.labels).toEqual(['January 01', 'January 02']);
      expect(chart.data.datasets.map((dataset) => dataset.label)).toEqual([
        'Unique authors',
        'Active authors',
      ]);
      expect(chart.options.plugins?.legend?.display).toBe(false);
      expect(element.querySelector<HTMLElement>('.line-chart__canvas-container')!.style.width).toBe(
        '350px',
      );
    });

    it('shows its own legend with the name and color of each series', async () => {
      const element = await render([UNIQUE, ACTIVE]);

      const items = Array.from(element.querySelectorAll('.line-chart__legend-item'));
      expect(items.map((item) => item.textContent!.trim())).toEqual(['Unique', 'Active']);
      expect(
        items.map(
          (item) =>
            item.querySelector<HTMLElement>('.line-chart__legend-rectangle')!.style.background,
        ),
      ).toEqual(['rgb(255, 0, 0)', 'rgb(0, 255, 0)']);
    });
  });
});
