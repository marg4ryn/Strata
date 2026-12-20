import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import {
  ButtonDirective,
  InfoTooltipComponent,
  LocalizedDatePipe,
  LocalizedNumberPipe,
} from '@app/shared/ui';
import type { AuthorStatistics } from '../../models/author-statistics.model';
import { LineChangesComponent } from '../commits/line-changes/line-changes.component';

/** What one developer did in the analysed range: when they worked, how much, and on what. */
@Component({
  selector: 'app-developer-profile',
  imports: [
    ButtonDirective,
    InfoTooltipComponent,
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

  /** The user asked to see the developer's commits. */
  showCommits = output<string>();
}
