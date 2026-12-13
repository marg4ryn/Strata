import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
} from '@angular/core';
import type { ResourceRef } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { marker } from '@jsverse/transloco-keys-manager/marker';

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
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  titleKey = input.required<string>();
  infoKey = input<string>();
  valueIsPercent = input(false);
  items = input.required<readonly CodeCityListItem[]>();
  /** The data the items come from, to show while it loads or when it fails. */
  data = input.required<ResourceRef<unknown>>();
  /** What to say when there are no items, such as that a file has to be picked first. */
  emptyKey = input<string>(marker('common.noData'));

  constructor() {
    afterRenderEffect(() => {
      const path = this.state.selectedNodePath();
      this.items();
      if (path === null) return;
      this.scrollToItem(path);
    });
  }

  private scrollToItem(path: string): void {
    const button = Array.from(
      this.host.nativeElement.querySelectorAll<HTMLElement>('[data-path]'),
    ).find((element) => element.dataset['path'] === path);
    if (!button) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    button.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
  }
}
