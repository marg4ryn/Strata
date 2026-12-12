import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import { LocalizedDatePipe, LocalizedNumberPipe } from '@app/shared/ui';
import type { CommitDetails } from '../../../models/commits.model';
import { commitSiteName, splitPath } from '../../../utils/commits/commits.utils';
import { LineChangesComponent } from '../line-changes/line-changes.component';

/** What one commit changed: its message, author, date and the files with their changed lines. */
@Component({
  selector: 'app-commit-details',
  imports: [LineChangesComponent, LocalizedDatePipe, LocalizedNumberPipe, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './commit-details.component.html',
  styleUrl: './commit-details.component.scss',
})
export class CommitDetailsComponent {
  commit = input.required<CommitDetails>();

  /** The user asked to see only the commits of this author. */
  authorSelected = output<string>();
  /** The user asked to see only the commits that changed this file. */
  pathSelected = output<string>();

  siteName = computed(() => {
    const url = this.commit().url;
    return url ? commitSiteName(url) : null;
  });

  files = computed(() => this.commit().files.map((file) => ({ ...file, ...splitPath(file.path) })));
}
