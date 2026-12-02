import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { marker } from '@jsverse/transloco-keys-manager/marker';

import { DropdownComponent } from '@app/shared/ui';
import type { DropdownOption } from '@app/shared/ui';
import { DataSectionComponent } from '../data-section/data-section.component';
import { LineChartComponent } from '../../charts/line-chart/line-chart.component';
import type {
  ChartAggregationMode,
  ChartAggregationPeriod,
  ChartSeries,
} from '../../../utils/aggregation/aggregation.utils';

@Component({
  selector: 'app-line-chart-section',
  imports: [LineChartComponent, DropdownComponent, DataSectionComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './line-chart-section.component.html',
  styleUrl: './line-chart-section.component.scss',
})
export class LineChartSectionComponent {
  series = input.required<ChartSeries[]>();
  modes = input<ChartAggregationMode[]>(['sum']);

  readonly ariaLabelKey = marker('analysisResults.aggregation.ariaLabel');
  readonly selectedPeriod = signal<ChartAggregationPeriod>('week');

  readonly options: DropdownOption<ChartAggregationPeriod>[] = [
    { value: 'day', labelKey: marker('analysisResults.aggregation.day') },
    { value: 'week', labelKey: marker('analysisResults.aggregation.week') },
    { value: 'biweek', labelKey: marker('analysisResults.aggregation.biweek') },
    { value: 'month', labelKey: marker('analysisResults.aggregation.month') },
  ];
}
