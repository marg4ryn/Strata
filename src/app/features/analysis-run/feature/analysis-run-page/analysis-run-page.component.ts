import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { marker } from '@jsverse/transloco-keys-manager/marker';

import { delayedLoading } from '@app/shared/utils';
import { AnalysisTargetFormComponent } from '../../ui/analysis-target-form/analysis-target-form.component';
import { AnalysisProgressSpinnerComponent } from '../../ui/analysis-progress-spinner/analysis-progress-spinner.component';
import { AnalysisErrorModalComponent } from '../../ui/analysis-error-modal/analysis-error-modal.component';
import { AnalysisUnfinishedModalComponent } from '../../ui/analysis-unfinished-modal/analysis-unfinished-modal.component';
import { AnalysisStatus } from '../../analysis-run.model';
import { AnalysisRunFacade } from '../../analysis-run.facade';

const LOADING_DELAY = 300;
const LOADING_MIN_DISPLAY = 1000;

@Component({
  selector: 'app-analysis-run-page',
  imports: [
    AnalysisTargetFormComponent,
    AnalysisProgressSpinnerComponent,
    AnalysisErrorModalComponent,
    AnalysisUnfinishedModalComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './analysis-run-page.component.html',
  styleUrl: './analysis-run-page.component.scss',
})
export class AnalysisRunPageComponent {
  protected readonly facade = inject(AnalysisRunFacade);

  /** The spinner waits a moment before it appears, and then stays long enough to be read. */
  readonly showLoading = delayedLoading(
    () => this.facade.isBusy(),
    () => LOADING_DELAY,
    () => LOADING_MIN_DISPLAY,
  );

  retryAnalysis(): void {
    // The spinner replaces the error modal at once, without the delay.
    this.showLoading.showNow();
    this.facade.retryAnalysis();
  }

  readonly labelKey = computed(() => {
    const progress = this.facade.progress();
    return progress ? `${AnalysisStatus[progress]}` : marker('analysisRun.progress.connecting');
  });
}
