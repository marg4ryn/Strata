import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
  computed,
  inject,
  DestroyRef,
} from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { marker } from '@jsverse/transloco-keys-manager/marker';

import { ConfirmOperationService, IconButtonDirective, LocalizedDatePipe } from '@app/shared/ui';
import { repoNameFromUrl } from '@app/shared/utils';
import type { AnalysisHistoryEntry } from '../../analysis-history.model';

@Component({
  selector: 'app-analysis-history-item',
  imports: [TranslocoPipe, LocalizedDatePipe, IconButtonDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './analysis-history-item.component.html',
  styleUrl: './analysis-history-item.component.scss',
})
export class AnalysisHistoryItemComponent {
  private readonly confirmModal = inject(ConfirmOperationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly historyEntry = input.required<AnalysisHistoryEntry>();
  readonly removeEntry = output<string>();
  readonly loadEntry = output<string>();

  readonly repoName = computed(() => repoNameFromUrl(this.historyEntry().target.targetURL));

  async loadAnalysis(): Promise<void> {
    const confirmed = await this.confirmModal.confirm(
      this.destroyRef,
      marker('confirmations.loadAnalysis'),
      'confirm',
      { repoName: this.repoName() },
    );
    if (!confirmed) return;
    this.loadEntry.emit(this.historyEntry().analysisId);
  }

  async removeHistoryEntry(): Promise<void> {
    const confirmed = await this.confirmModal.confirm(
      this.destroyRef,
      marker('confirmations.deleteAnalysis'),
      'danger',
      { repoName: this.repoName() },
    );
    if (!confirmed) return;
    this.removeEntry.emit(this.historyEntry().analysisId);
  }
}
