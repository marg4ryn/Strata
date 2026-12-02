import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { TranslocoService } from '@jsverse/transloco';
import { Chart } from 'chart.js';
import type { ChartConfiguration, Scale, Tick, TooltipItem } from 'chart.js';

import { getTranslocoModule } from '@app/core/transloco';
import { provideAnalysisCharts } from '../charts.providers';
import { BarChartComponent } from './bar-chart.component';
import type {
  ChartAggregationPeriod,
  ChartSeries,
} from '../../../utils/aggregation/aggregation.utils';

/** Deleted lines come as negative values, so their bars go below the axis. */
const ADDED: ChartSeries = {
  legendLabelKey: 'analysisResults.charts.codeChurn.added.legend',
  tooltipLabelKey: 'analysisResults.charts.codeChurn.added.tooltip',
  color: '#ff0000',
  points: [
    { date: '2024-01-01', value: 10 },
    { date: '2024-01-02', value: 20 },
  ],
};

const DELETED: ChartSeries = {
  legendLabelKey: 'analysisResults.charts.codeChurn.deleted.legend',
  tooltipLabelKey: 'analysisResults.charts.codeChurn.deleted.tooltip',
  color: '#00ff00',
  points: [{ date: '2024-01-02', value: -5 }],
};

/**
 * Drawing a Chart.js chart takes most of the time of a test, so most tests read the chart
 * configuration without rendering. The tests under 'rendering' draw the chart.
 */
describe('BarChartComponent', () => {
  let fixture: ComponentFixture<BarChartComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
      providers: [provideAnalysisCharts()],
    });
  });

  function create(
    series: ChartSeries[],
    period: ChartAggregationPeriod = 'day',
  ): BarChartComponent {
    fixture = TestBed.createComponent(BarChartComponent);
    fixture.componentRef.setInput('series', series);
    fixture.componentRef.setInput('period', period);
    return fixture.componentInstance;
  }

  function data(chart: BarChartComponent) {
    return chart.chartData()!.datasets.map((dataset) => dataset.data);
  }

  function tooltipLabel(chart: BarChartComponent, y: number | null): string {
    const label = chart.chartOptions()!.plugins!.tooltip!.callbacks!.label!;
    return label.call(
      {} as never,
      { dataset: { label: 'Deleted lines' }, parsed: { y } } as TooltipItem<'bar'>,
    ) as string;
  }

  function axisLabel(chart: BarChartComponent, value: number): string {
    const callback = chart.chartOptions()!.scales!['y']!.ticks!.callback!;
    return callback.call({} as Scale, value, 0, [] as Tick[]) as string;
  }

  it('puts the buckets of all series on one sorted axis, with 0 where a series has none', () => {
    const chart = create([DELETED, ADDED]);

    expect(chart.chartData()!.labels).toEqual(['January 01', 'January 02']);
    expect(data(chart)).toEqual([
      [0, -5],
      [10, 20],
    ]);
  });

  it('names and colors each bar after its series', () => {
    const chart = create([DELETED]);

    expect(chart.chartData()!.datasets[0]).toMatchObject({
      label: 'Deleted lines',
      borderColor: '#00ff00',
      backgroundColor: '#00ff00',
    });
  });

  it('sums the points by the period', () => {
    const chart = create([ADDED, DELETED], 'month');

    expect(chart.chartData()!.labels).toEqual(['January 2024']);
    expect(data(chart)).toEqual([[30], [-5]]);
  });

  it('widens the chart by 15px per bucket, to at least 350px', () => {
    const daily = (days: number): ChartSeries => ({
      ...ADDED,
      points: Array.from({ length: days }, (_, i) => ({
        date: `2024-01-${String(i + 1).padStart(2, '0')}`,
        value: 1,
      })),
    });

    expect(create([]).chartWidth()).toBe(350);
    expect(create([daily(23)]).chartWidth()).toBe(350);
    expect(create([daily(30)]).chartWidth()).toBe(450);
  });

  it('shows values below the axis without a minus sign', () => {
    const chart = create([ADDED, DELETED]);

    expect(tooltipLabel(chart, -1234)).toBe(' Deleted lines: 1,234');
    expect(tooltipLabel(chart, null)).toBe(' Deleted lines: 0');
    expect(axisLabel(chart, -1000)).toBe('1,000');
  });

  it('follows the active language', () => {
    const chart = create([DELETED], 'month');

    TestBed.inject(TranslocoService).setActiveLang('pl');

    expect(chart.chartData()!.labels).toEqual(['styczeń 2024']);
    expect(chart.chartData()!.datasets[0].label).toBe('Linie usunięte');
    expect(chart.chartOptions()!.locale).toBe('pl');
    // Polish groups thousands with a no-break space.
    expect(axisLabel(chart, -12345)).toBe('12 345');
  });

  describe('rendering', () => {
    async function render(series: ChartSeries[]): Promise<HTMLElement> {
      create(series);
      fixture.detectChanges();
      await fixture.whenStable();
      return fixture.nativeElement;
    }

    it('draws stacked bars from the chart data, without the Chart.js legend', async () => {
      const element = await render([ADDED, DELETED]);

      const chart = Chart.getChart(element.querySelector('canvas')!)!;
      expect((chart.config as ChartConfiguration).type).toBe('bar');
      expect(chart.data.labels).toEqual(['January 01', 'January 02']);
      expect(chart.data.datasets.map((dataset) => dataset.label)).toEqual([
        'Added lines',
        'Deleted lines',
      ]);
      expect(chart.options.scales).toMatchObject({ x: { stacked: true }, y: { stacked: true } });
      expect(chart.options.plugins?.legend?.display).toBe(false);
      expect(element.querySelector<HTMLElement>('.bar-chart__canvas-container')!.style.width).toBe(
        '350px',
      );
    });

    it('shows its own legend with the name and color of each series', async () => {
      const element = await render([ADDED, DELETED]);

      const items = Array.from(element.querySelectorAll('.bar-chart__legend-item'));
      expect(items.map((item) => item.textContent!.trim())).toEqual(['Added', 'Deleted']);
      expect(
        items.map(
          (item) =>
            item.querySelector<HTMLElement>('.bar-chart__legend-rectangle')!.style.background,
        ),
      ).toEqual(['rgb(255, 0, 0)', 'rgb(0, 255, 0)']);
    });
  });
});
