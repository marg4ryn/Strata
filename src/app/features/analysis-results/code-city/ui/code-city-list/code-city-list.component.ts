import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import type { ResourceRef } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import { InfoTooltipComponent, LocalizedNumberPipe } from '@app/shared/ui';
import { CodeCityStateService } from '../../data-access/code-city-state/code-city-state.service';
import { SidebarResourceComponent } from '../sidebar-resource/sidebar-resource.component';

export interface CodeCityListItem {
  path: string;
  name: string;
  value: number;
  color: string;
  colorIntensity: number;
}

@Component({
  selector: 'app-code-city-list',
  imports: [InfoTooltipComponent, LocalizedNumberPipe, SidebarResourceComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './code-city-list.component.html',
  styleUrl: './code-city-list.component.scss',
})
export class CodeCityListComponent {
  readonly state = inject(CodeCityStateService);

  titleKey = input.required<string>();
  infoKey = input<string>();
  valueIsPercent = input(false);
  items = input.required<readonly CodeCityListItem[]>();
  /** The data the items come from, to show while it loads or when it fails. */
  data = input.required<ResourceRef<unknown>>();
}
