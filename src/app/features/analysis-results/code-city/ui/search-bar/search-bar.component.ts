import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  model,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';

import { IconButtonDirective } from '@app/shared/ui';
import type { CityItem } from '../../../models/code-city.model';
import { listHover } from '../../utils/list-hover/list-hover.utils';
import { navigateList } from '../../utils/list-navigation/list-navigation.utils';
import { searchNodes } from '../../utils/node-search/node-search.utils';
import { NodeIconComponent } from '../node-icon/node-icon.component';

let nextId = 0;

@Component({
  selector: 'app-search-bar',
  imports: [FormsModule, IconButtonDirective, NodeIconComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './search-bar.component.html',
  styleUrl: './search-bar.component.scss',
})
export class SearchBarComponent {
  private readonly transloco = inject(TranslocoService);

  /** Links the field to the results it controls. */
  protected readonly resultsId = `search-bar-results-${nextId++}`;

  items = input<readonly CityItem[]>([]);
  maxResults = input(10);

  selectedNodePath = model<string | null>(null);
  hoveredNodePath = model<string | null>(null);
  keyboardNavigationActive = model(false);

  query = signal('');
  isFocused = signal(false);

  private readonly activeLang = toSignal(this.transloco.langChanges$, {
    initialValue: this.transloco.getActiveLang(),
  });

  filteredItems = computed(() => searchNodes(this.items(), this.query(), this.activeLang()));

  showDropdown = computed(() => this.isFocused());
  /** Results, or that there are none, only once something is typed. */
  showResults = computed(() => this.showDropdown() && this.query().trim() !== '');
  visibleItems = computed(() => this.filteredItems().slice(0, this.maxResults()));

  private readonly hover = listHover(this.hoveredNodePath, () =>
    this.showResults() ? this.visibleItems().map((item) => item.path) : [],
  );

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
    if (event.key === 'Escape') {
      // The city clears its selection on Escape, which is not meant when leaving the search.
      event.preventDefault();
      event.stopPropagation();
      this.isFocused.set(false);
      this.keyboardNavigationActive.set(false);
      (event.target as HTMLElement).blur();
      return;
    }

    if (navigateList(event, '.search-bar__result') === 'arrow') {
      this.keyboardNavigationActive.set(true);
    }
  }

  selectCityNode(item: CityItem): void {
    this.selectedNodePath.set(item.path);
    this.query.set('');
    this.isFocused.set(false);
    this.keyboardNavigationActive.set(false);
  }

  setCityNodeHover(item: CityItem): void {
    this.hover.enter(item.path);
  }

  setCityNodePointerHover(item: CityItem): void {
    this.keyboardNavigationActive.set(false);
    this.setCityNodeHover(item);
  }

  resetCityNodeHover(item: CityItem): void {
    this.hover.leave(item.path);
  }
}
