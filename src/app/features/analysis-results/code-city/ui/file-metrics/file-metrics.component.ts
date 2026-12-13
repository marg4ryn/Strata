import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import { InfoTooltipComponent, LocalizedDatePipe, LocalizedNumberPipe } from '@app/shared/ui';
import type { FileMetrics } from '../../utils/file-metrics/file-metrics.utils';
import { MetricScaleComponent } from '../metric-scale/metric-scale.component';
import { OwnershipFigureComponent } from '../ownership-figure/ownership-figure.component';

@Component({
  selector: 'app-file-metrics',
  imports: [
    InfoTooltipComponent,
    LocalizedDatePipe,
    LocalizedNumberPipe,
    MetricScaleComponent,
    OwnershipFigureComponent,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './file-metrics.component.html',
  styleUrl: './file-metrics.component.scss',
})
export class FileMetricsComponent {
  readonly metrics = input.required<FileMetrics>();
}
