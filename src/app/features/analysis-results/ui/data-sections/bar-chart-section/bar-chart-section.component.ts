import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { marker } from '@jsverse/transloco-keys-manager/marker';

import { DropdownComponent } from '@app/shared/ui';
import type { DropdownOption } from '@app/shared/ui';
import { DataSectionComponent } from '../data-section/data-section.component';
import { BarChartComponent } from '../../charts/bar-chart/bar-chart.component';
import type {
  ChartAggregationPeriod,
  ChartSeries,
} from '../../../utils/aggregation/aggregation.utils';

@Component({
  selector: 'app-bar-chart-section',
  imports: [BarChartComponent, DropdownComponent, DataSectionComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './bar-chart-section.component.scss',
  templateUrl: './bar-chart-section.component.html',
})
export class BarChartSectionComponent {
  series = input.required<ChartSeries[]>();

  /** Pages pass their series even without points, and an empty chart would show nothing. */
  readonly hasData = computed(() => this.series().some((s) => s.points.length > 0));

  readonly ariaLabelKey = marker('analysisResults.aggregation.ariaLabel');
  readonly selectedPeriod = signal<ChartAggregationPeriod>('week');

  readonly options: DropdownOption<ChartAggregationPeriod>[] = [
    { value: 'day', labelKey: marker('analysisResults.aggregation.day') },
    { value: 'week', labelKey: marker('analysisResults.aggregation.week') },
    { value: 'biweek', labelKey: marker('analysisResults.aggregation.biweek') },
    { value: 'month', labelKey: marker('analysisResults.aggregation.month') },
  ];
}
