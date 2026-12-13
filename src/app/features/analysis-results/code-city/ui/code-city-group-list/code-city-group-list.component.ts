import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  model,
} from '@angular/core';
import type { ResourceRef } from '@angular/core';

import { FeatureListComponent } from '../feature-list/feature-list.component';
import type { FeatureListItem } from '../feature-list/feature-list.component';

/**
 * Moving the pointer this far between pressing and releasing it is a drag, such as turning the
 * city, not a click. The same as in the city.
 */
const DRAG_DISTANCE = 15;

export interface CodeCityGroupItem {
  /** Tells the group apart from the others, such as a file type or an author. */
  key: string;
  name: string;
  /** Shown instead of the name, translated, when the name has to be translated. */
  nameKey?: string;
  /** Such as the number of files in the group. */
  value: number;
  color: string;
}

/**
 * A list of groups of files, such as file types. Hovering a group, or clicking it to keep it,
 * makes it the active group, whose files the page highlights in the city. A click anywhere
 * else, or Escape, lets the kept group go.
 */
@Component({
  selector: 'app-code-city-group-list',
  imports: [FeatureListComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './code-city-group-list.component.html',
  styleUrl: './code-city-group-list.component.scss',
  host: {
    '(document:pointerdown)': 'rememberPress($event)',
    '(document:click)': 'releaseOnClickElsewhere($event)',
    '(document:keydown.escape)': 'selectedGroup.set(null)',
  },
})
export class CodeCityGroupListComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private pressedAt: { x: number; y: number } | null = null;

  titleKey = input.required<string>();
  infoKey = input<string>();
  valueIsPercent = input(false);
  items = input.required<readonly CodeCityGroupItem[]>();
  /** The data the groups come from, to show while it loads or when it fails. */
  data = input.required<ResourceRef<unknown>>();

  /** The group clicked, kept until it is clicked again. */
  selectedGroup = model<string | null>(null);
  hoveredGroup = model<string | null>(null);

  protected readonly listItems = computed<FeatureListItem[]>(() =>
    this.items().map((item) => ({ ...item, colorIntensity: 1 })),
  );

  protected toggle(key: string): void {
    this.selectedGroup.update((selected) => (selected === key ? null : key));
  }

  protected leave(key: string): void {
    if (this.hoveredGroup() === key) this.hoveredGroup.set(null);
  }

  protected rememberPress(event: PointerEvent): void {
    this.pressedAt = { x: event.clientX, y: event.clientY };
  }

  /** Lets the kept group go on a click outside the groups, but not after a drag. */
  protected releaseOnClickElsewhere(event: MouseEvent): void {
    if (this.selectedGroup() === null) return;

    const target = event.target;
    const onGroup =
      target instanceof Element &&
      target.closest('.feature-list__item') !== null &&
      this.host.nativeElement.contains(target);
    if (onGroup) return;

    // A click from the keyboard has no pointer, so it is never a drag.
    const pressedAt = this.pressedAt;
    if (
      event.detail > 0 &&
      pressedAt &&
      Math.hypot(event.clientX - pressedAt.x, event.clientY - pressedAt.y) >= DRAG_DISTANCE
    ) {
      return;
    }

    this.selectedGroup.set(null);
  }
}
