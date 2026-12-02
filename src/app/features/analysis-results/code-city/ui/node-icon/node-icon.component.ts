import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import type { CityNodeType } from '../../../models/code-city.model';

/** The folder or file icon of a repository node, shared by the explorer and the search. */
@Component({
  selector: 'app-node-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './node-icon.component.html',
  host: {
    'aria-hidden': 'true',
    '[class]': 'classes()',
    style: 'display: inline-flex; flex-shrink: 0',
  },
})
export class NodeIconComponent {
  type = input.required<CityNodeType>();
  /** Width and height in pixels. */
  size = input(16);
  classes = computed(() => `node-icon node-icon--${this.type()}`);
}
