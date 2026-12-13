import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import type { ResourceRef } from '@angular/core';
import { marker } from '@jsverse/transloco-keys-manager/marker';

import { CodeCityStateService } from '../../data-access/code-city-state/code-city-state.service';
import { FeatureListComponent } from '../feature-list/feature-list.component';
import type { FeatureListEnter, FeatureListItem } from '../feature-list/feature-list.component';

export interface CodeCityListItem {
  path: string;
  name: string;
  value: number;
  color: string;
  colorIntensity: number;
}

/** A list of files, which shares the selected and the hovered file with the city. */
@Component({
  selector: 'app-code-city-list',
  imports: [FeatureListComponent],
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
  /** What to say when there are no items, such as that a file has to be picked first. */
  emptyKey = input<string>(marker('common.noData'));

  protected readonly listItems = computed<FeatureListItem[]>(() =>
    this.items().map((item) => ({ ...item, key: item.path })),
  );

  protected select(path: string): void {
    this.state.selectedNodePath.set(path);
    this.state.keyboardNavigationActive.set(false);
  }

  protected hover({ key, keyboard }: FeatureListEnter): void {
    this.state.hoveredNodePath.set(key);
    this.state.keyboardNavigationActive.set(keyboard);
  }
}
