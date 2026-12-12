import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import { ButtonDirective, LocalizedDatePipe, LocalizedNumberPipe } from '@app/shared/ui';
import type { AuthorStatistics } from '../../../models/author-statistics.model';
import { commitShare } from '../../../utils/developers/developers.utils';
import { LineChangesComponent } from '../../commits/line-changes/line-changes.component';

/** What one developer did in the analysed range: when they worked, how much, and on what. */
@Component({
  selector: 'app-developer-profile',
  imports: [
    ButtonDirective,
    LineChangesComponent,
    LocalizedDatePipe,
    LocalizedNumberPipe,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './developer-profile.component.html',
  styleUrl: './developer-profile.component.scss',
})
export class DeveloperProfileComponent {
  developer = input.required<AuthorStatistics>();
  /** The commits of all developers, to show this developer's share of them. */
  totalCommits = input.required<number>();

  /** The user asked to see the developer's commits. */
  showCommits = output<string>();

  share = computed(() => commitShare(this.developer().commits, this.totalCommits()));
}
