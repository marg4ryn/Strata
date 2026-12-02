import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { ResourceRef } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import { ButtonDirective, LoadingSpinnerComponent } from '@app/shared/ui';
import { delayedLoading } from '@app/shared/utils';

/**
 * The data of a Code City page in the shell's sidebar: a small loader while it loads, an error
 * with a retry when it fails, or the page's own content. Unlike the full-page resource view, it
 * fits the sidebar and keeps the page's heading in place.
 */
@Component({
  selector: 'app-sidebar-resource',
  imports: [ButtonDirective, LoadingSpinnerComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './sidebar-resource.component.html',
  styleUrl: './sidebar-resource.component.scss',
})
export class SidebarResourceComponent {
  readonly data = input.required<ResourceRef<unknown>>();
  readonly delay = input(200);
  readonly minDisplay = input(300);

  protected readonly showLoading = delayedLoading(
    () => this.data().isLoading(),
    this.delay,
    this.minDisplay,
  );
}
