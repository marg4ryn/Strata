import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import { InfoTooltipComponent } from '@app/shared/ui';

/**
 * The frame of a section in a column of panels, such as the lists beside the Code City: a title,
 * an optional explanation behind an info icon, and the projected content below them.
 */
@Component({
  selector: 'app-panel-section',
  imports: [InfoTooltipComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './panel-section.component.html',
  styleUrl: './panel-section.component.scss',
})
export class PanelSectionComponent {
  titleKey = input.required<string>();
  infoKey = input<string>();
}
