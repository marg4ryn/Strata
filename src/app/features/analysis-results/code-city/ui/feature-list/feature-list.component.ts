import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  output,
} from '@angular/core';
import type { ResourceRef } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { marker } from '@jsverse/transloco-keys-manager/marker';

import { LocalizedNumberPipe } from '@app/shared/ui';
import { PanelSectionComponent } from '../../../ui/panel-section/panel-section.component';
import { SidebarResourceComponent } from '../sidebar-resource/sidebar-resource.component';

export interface FeatureListItem {
  /** Tells the item apart from the others: a path, or the name of a group of files. */
  key: string;
  name: string;
  /** Shown instead of the name, translated, when the name has to be translated. */
  nameKey?: string;
  value: number;
  color: string;
  colorIntensity: number;
}

/** How an item came to be hovered: the pointer moved over it, or the focus moved to it. */
export interface FeatureListEnter {
  key: string;
  keyboard: boolean;
}

/**
 * The look of a list in the sidebar of the code city: a section with items with a value and a
 * color, and what to show while the data loads. It only reports what is done to its items; the list
 * that uses it decides what they mean.
 */
@Component({
  selector: 'app-feature-list',
  imports: [LocalizedNumberPipe, PanelSectionComponent, SidebarResourceComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './feature-list.component.html',
  styleUrl: './feature-list.component.scss',
})
export class FeatureListComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  titleKey = input.required<string>();
  infoKey = input<string>();
  valueIsPercent = input(false);
  items = input.required<readonly FeatureListItem[]>();
  /** The data the items come from, to show while it loads or when it fails. */
  data = input.required<ResourceRef<unknown>>();
  /** What to say when there are no items, such as that a file has to be picked first. */
  emptyKey = input<string>(marker('common.noData'));
  selectedKey = input<string | null>(null);
  hoveredKey = input<string | null>(null);

  readonly itemClick = output<string>();
  readonly itemEnter = output<FeatureListEnter>();
  readonly itemLeave = output<string>();

  constructor() {
    afterRenderEffect(() => {
      const key = this.selectedKey();
      this.items();
      if (key === null) return;
      this.scrollToItem(key);
    });
  }

  private scrollToItem(key: string): void {
    const button = Array.from(
      this.host.nativeElement.querySelectorAll<HTMLElement>('[data-key]'),
    ).find((element) => element.dataset['key'] === key);
    if (!button) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    button.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
  }
}
