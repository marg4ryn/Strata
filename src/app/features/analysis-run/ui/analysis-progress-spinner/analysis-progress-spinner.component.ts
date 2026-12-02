import type { AfterViewInit, ElementRef, OnDestroy } from '@angular/core';
import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
  inject,
  viewChild,
  DestroyRef,
} from '@angular/core';
import { FocusMonitor } from '@angular/cdk/a11y';
import { TranslocoPipe } from '@jsverse/transloco';

import { ButtonDirective, ConfirmOperationService, LoadingSpinnerComponent } from '@app/shared/ui';
import { heldValue } from '@app/shared/utils';
import type { PendingAnalysis } from '../../analysis-run.model';
import { InfoPanelComponent } from '../info-panel/info-panel.component';

/** How long each progress message stays at least, so it can be read. */
const LABEL_MIN_DISPLAY = 800;

@Component({
  selector: 'app-analysis-progress-spinner',
  imports: [ButtonDirective, LoadingSpinnerComponent, InfoPanelComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './analysis-progress-spinner.component.html',
  styleUrl: './analysis-progress-spinner.component.scss',
})
export class AnalysisProgressSpinnerComponent implements AfterViewInit, OnDestroy {
  private readonly confirmModal = inject(ConfirmOperationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly focusMonitor = inject(FocusMonitor);

  readonly firstButton = viewChild.required<ElementRef<HTMLButtonElement>>('firstButton');

  readonly pendingAnalysis = input<PendingAnalysis | null>();
  readonly labelKey = input<string>('');
  readonly isAborting = input<boolean>(false);

  readonly abortEvent = output<void>();

  protected readonly shownLabelKey = heldValue(this.labelKey, () => LABEL_MIN_DISPLAY);

  ngAfterViewInit(): void {
    this.focusMonitor.focusVia(this.firstButton(), 'program');
  }

  ngOnDestroy(): void {
    this.focusMonitor.stopMonitoring(this.firstButton());
  }

  async abortAnalysis(): Promise<void> {
    const confirmed = await this.confirmModal.confirm(this.destroyRef);
    if (!confirmed) return;
    this.abortEvent.emit();
  }
}
