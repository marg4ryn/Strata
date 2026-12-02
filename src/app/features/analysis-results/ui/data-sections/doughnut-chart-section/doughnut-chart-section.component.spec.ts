import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { Chart } from 'chart.js';

import { getTranslocoModule } from '@app/core/transloco';
import { provideAnalysisCharts } from '../../charts/charts.providers';
import { DoughnutChartSectionComponent } from './doughnut-chart-section.component';
import type { DoughnutChartItem } from '../../charts/doughnut-chart/doughnut-chart.component';

const CODE: DoughnutChartItem = {
  legendLabelKey: 'analysisResults.charts.codeBreakdown.code.legend',
  tooltipLabelKey: 'analysisResults.charts.codeBreakdown.code.tooltip',
  value: 100,
  color: '#111111',
};

@Component({
  imports: [DoughnutChartSectionComponent],
  template: `<app-doughnut-chart-section [items]="items()">Code</app-doughnut-chart-section>`,
})
class HostComponent {
  readonly items = signal<DoughnutChartItem[]>([CODE]);
}

describe('DoughnutChartSectionComponent', () => {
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

  it('shows the title and a doughnut chart of the items', async () => {
    const element = await render();

    expect(element.querySelector('.doughnut-chart-section__title')!.textContent!.trim()).toBe(
      'Code',
    );
    const chart = Chart.getChart(element.querySelector('canvas')!)!;
    expect(chart.data.labels).toEqual(['Code']);
    expect(chart.data.datasets[0].data).toEqual([100]);
  });

  it('shows that there is no data instead of the chart', async () => {
    fixture.componentInstance.items.set([]);
    const element = await render();

    expect(element.querySelector('canvas')).toBeNull();
    expect(element.querySelector('.doughnut-chart-section__no-data')!.textContent!.trim()).toBe(
      'No data to display',
    );
  });
});
