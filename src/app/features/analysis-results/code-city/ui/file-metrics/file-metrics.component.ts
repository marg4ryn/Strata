import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';

import {
  InfoTooltipComponent,
  LocalizedDatePipe,
  LocalizedNumberPipe,
  NavLinkDirective,
} from '@app/shared/ui';
import { fileLinkUrl } from '../../utils/file-metrics/file-metrics.utils';
import type { FileLink, FileMetrics } from '../../utils/file-metrics/file-metrics.utils';
import { MetricScaleComponent } from '../metric-scale/metric-scale.component';
import { OwnershipFigureComponent } from '../ownership-figure/ownership-figure.component';

/**
 * A file's metrics. The highlights, the type, some metrics and the owners link to the screens
 * that show more about them, with the file's group selected there.
 */
@Component({
  selector: 'app-file-metrics',
  imports: [
    InfoTooltipComponent,
    LocalizedDatePipe,
    LocalizedNumberPipe,
    MetricScaleComponent,
    NavLinkDirective,
    OwnershipFigureComponent,
    RouterLink,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './file-metrics.component.html',
  styleUrl: './file-metrics.component.scss',
})
export class FileMetricsComponent {
  readonly metrics = input.required<FileMetrics>();
  /** The analysis the links lead into. */
  readonly analysisId = input.required<string>();

  protected url(link: FileLink): string {
    return fileLinkUrl(this.analysisId(), link);
  }
}
