import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { TranslocoService } from '@jsverse/transloco';
import { Chart } from 'chart.js';
import type { ChartConfiguration, TooltipItem } from 'chart.js';

import { getTranslocoModule } from '@app/core/transloco';
import { provideAnalysisCharts } from '../charts.providers';
import { DoughnutChartComponent } from './doughnut-chart.component';
import type { DoughnutChartItem } from './doughnut-chart.component';

const ITEMS: DoughnutChartItem[] = [
  {
    legendLabelKey: 'analysisResults.charts.codeBreakdown.code.legend',
    tooltipLabelKey: 'analysisResults.charts.codeBreakdown.code.tooltip',
    value: 1234,
    color: '#111111',
  },
  {
    legendLabelKey: 'analysisResults.charts.codeBreakdown.comments.legend',
    tooltipLabelKey: 'analysisResults.charts.codeBreakdown.comments.tooltip',
    value: 50,
    color: '#222222',
  },
];

/**
 * Drawing a Chart.js chart takes most of the time of a test, so most tests read the chart
 * configuration without rendering. The test under 'rendering' draws the chart.
 */
describe('DoughnutChartComponent', () => {
  let fixture: ComponentFixture<DoughnutChartComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
      providers: [provideAnalysisCharts()],
    });
  });

  function create(items: DoughnutChartItem[]): DoughnutChartComponent {
    fixture = TestBed.createComponent(DoughnutChartComponent);
    fixture.componentRef.setInput('items', items);
    return fixture.componentInstance;
  }

  function tooltip(chart: DoughnutChartComponent, dataIndex: number) {
    const callbacks = chart.chartOptions()!.plugins!.tooltip!.callbacks!;
    const item = { dataIndex, parsed: ITEMS[dataIndex].value } as TooltipItem<'doughnut'>;
    return {
      title: callbacks.title!.call({} as never, [item]),
      label: callbacks.label!.call({} as never, item),
    };
  }

  it('shows a slice for each item with its translated name, value and color', () => {
    const chart = create(ITEMS);

    expect(chart.chartData().labels).toEqual(['Code', 'Comments']);
    expect(chart.chartData().datasets[0]).toMatchObject({
      data: [1234, 50],
      backgroundColor: ['#111111', '#222222'],
    });
  });

  it('shows the translated tooltip label and a localized value, without a title', () => {
    expect(tooltip(create(ITEMS), 0)).toEqual({ title: '', label: ' Lines of code: 1,234' });
  });

  it('follows the active language', () => {
    const chart = create(ITEMS);

    TestBed.inject(TranslocoService).setActiveLang('pl');

    expect(chart.chartData().labels).toEqual(['Kod', 'Komentarze']);
    expect(tooltip(chart, 0).label).toBe(' Linie kodu: 1234');
    expect(chart.chartOptions()!.locale).toBe('pl');
  });

  describe('rendering', () => {
    it('draws a doughnut from the chart data, with the Chart.js legend below it', async () => {
      create(ITEMS);
      fixture.detectChanges();
      await fixture.whenStable();

      const chart = Chart.getChart(fixture.nativeElement.querySelector('canvas'))!;
      expect((chart.config as ChartConfiguration).type).toBe('doughnut');
      expect(chart.data.labels).toEqual(['Code', 'Comments']);
      expect(chart.data.datasets[0].data).toEqual([1234, 50]);
      expect(chart.options.plugins?.legend).toMatchObject({ display: true, position: 'bottom' });
    });
  });
});
