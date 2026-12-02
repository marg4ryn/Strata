import { FormsModule } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { ChangeDetectionStrategy, Component, computed, input, model, signal } from '@angular/core';

import { IconButtonDirective } from '@app/shared/ui';
import type { CityItem } from '../../../models/code-city.model';
import { NodeIconComponent } from '../node-icon/node-icon.component';

@Component({
  selector: 'app-search-bar',
  imports: [FormsModule, IconButtonDirective, NodeIconComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './search-bar.component.html',
  styleUrl: './search-bar.component.scss',
})
export class SearchBarComponent {
  items = input<readonly CityItem[]>([]);
  maxResults = input(10);

  selectedNodePath = model<string | null>(null);
  hoveredNodePath = model<string | null>(null);
  keyboardNavigationActive = model(false);

  query = signal('');
  isFocused = signal(false);

  filteredItems = computed(() => {
    const query = this.query().trim().toLocaleLowerCase();
    return this.items().filter((item) => item.name.toLocaleLowerCase().includes(query));
  });

  showDropdown = computed(() => this.isFocused());
  /** Results, or that there are none, only once something is typed. */
  showResults = computed(() => this.showDropdown() && this.query().trim() !== '');
  visibleItems = computed(() => this.filteredItems().slice(0, this.maxResults()));

  handleFocusOut(event: FocusEvent): void {
    const container = event.currentTarget;
    const nextTarget = event.relatedTarget;
    if (
      container instanceof HTMLElement &&
      nextTarget instanceof Node &&
      container.contains(nextTarget)
    ) {
      return;
    }
    this.isFocused.set(false);
    this.keyboardNavigationActive.set(false);
  }

  handleKeydown(event: KeyboardEvent): void {
    const container = event.currentTarget as HTMLElement;
    const target = event.target as HTMLElement;

    if (event.key === 'Escape') {
      event.preventDefault();
      this.isFocused.set(false);
      this.keyboardNavigationActive.set(false);
      target.blur();
      return;
    }

    const results = Array.from(
      container.querySelectorAll<HTMLButtonElement>('.search-bar__result'),
    );
    if (results.length === 0) return;

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      this.keyboardNavigationActive.set(true);
      const focusedResult = target.closest<HTMLButtonElement>('.search-bar__result');
      const currentIndex = focusedResult ? results.indexOf(focusedResult) : -1;
      const nextIndex =
        currentIndex < 0
          ? event.key === 'ArrowDown'
            ? 0
            : results.length - 1
          : (currentIndex + (event.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length;
      results[nextIndex].focus();
      return;
    }

    if (event.key === 'Enter') {
      const focusedResult = target.closest<HTMLButtonElement>('.search-bar__result');
      const result = focusedResult ?? (target instanceof HTMLInputElement ? results[0] : null);
      if (result) {
        event.preventDefault();
        result.click();
      }
    }
  }

  selectCityNode(item: CityItem): void {
    this.selectedNodePath.set(item.path);
    this.query.set('');
    this.isFocused.set(false);
    this.keyboardNavigationActive.set(false);
  }

  setCityNodeHover(item: CityItem): void {
    this.hoveredNodePath.set(item.path);
  }

  setCityNodePointerHover(item: CityItem): void {
    this.keyboardNavigationActive.set(false);
    this.setCityNodeHover(item);
  }

  resetCityNodeHover(): void {
    this.hoveredNodePath.set(null);
  }
}
