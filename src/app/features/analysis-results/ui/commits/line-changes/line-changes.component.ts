import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import { LocalizedNumberPipe } from '@app/shared/ui';
import { changeBlocks } from '../../../utils/commits/commits.utils';

/** The lines a change added and deleted, as numbers and as a row of blocks showing the balance. */
@Component({
  selector: 'app-line-changes',
  imports: [LocalizedNumberPipe, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './line-changes.component.html',
  styleUrl: './line-changes.component.scss',
})
export class LineChangesComponent {
  added = input.required<number>();
  deleted = input.required<number>();

  blocks = computed(() => changeBlocks(this.added(), this.deleted()));
}
