import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import { getTranslocoModule } from '@app/core/transloco';
import type { CityItem } from '../../../models/code-city.model';
import { SearchBarComponent } from './search-bar.component';

const ITEMS: CityItem[] = [
  { path: '/src', name: 'src', type: 'dir' },
  { path: '/src/main.ts', name: 'main.ts', type: 'file' },
  { path: '/src/Search.service.ts', name: 'Search.service.ts', type: 'file' },
  { path: '/src/services', name: 'services', type: 'dir' },
  { path: '/docs/main.md', name: 'main.md', type: 'file' },
];

/** Like the Code City Shell: two-way bindings to the shared selection and hover. */
@Component({
  imports: [SearchBarComponent],
  template: `<app-search-bar
      [items]="items"
      [maxResults]="maxResults()"
      [(selectedNodePath)]="selected"
      [(hoveredNodePath)]="hovered"
      [(keyboardNavigationActive)]="keyboard"
    />
    <button class="elsewhere">Elsewhere</button>`,
})
class ShellComponent {
  readonly items = ITEMS;
  readonly maxResults = signal(10);
  readonly selected = signal<string | null>(null);
  readonly hovered = signal<string | null>(null);
  readonly keyboard = signal(false);
}

describe('SearchBarComponent', () => {
  let fixture: ComponentFixture<ShellComponent>;
  let shell: ShellComponent;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [getTranslocoModule()] });
    fixture = TestBed.createComponent(ShellComponent);
    shell = fixture.componentInstance;
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.nativeElement.remove();
  });

  function query<T extends Element>(selector: string): T | null {
    fixture.detectChanges();
    return fixture.nativeElement.querySelector(selector);
  }

  function input(): HTMLInputElement {
    return query<HTMLInputElement>('input')!;
  }

  function results(): HTMLButtonElement[] {
    fixture.detectChanges();
    return Array.from(fixture.nativeElement.querySelectorAll('.search-bar__result'));
  }

  /** Each result as its icon, name and path. */
  function shown(): string[][] {
    return results().map((result) => [
      result.querySelector('app-node-icon')!.classList.contains('node-icon--dir') ? 'dir' : 'file',
      result.querySelector('.search-bar__result-name')!.textContent!.trim(),
      result.querySelector('.search-bar__result-path')!.textContent!.trim(),
    ]);
  }

  function search(text: string): void {
    input().focus();
    input().value = text;
    input().dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function key(target: HTMLElement, name: string): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
    target.dispatchEvent(event);
    fixture.detectChanges();
    return event;
  }

  function isOpen(): boolean {
    return query('.search-bar')!.classList.contains('search-bar--open');
  }

  describe('closed', () => {
    it('is a round button with a search icon and a labelled field', () => {
      expect(isOpen()).toBe(false);
      expect(query('.search-bar__icon')).not.toBeNull();
      expect(input().getAttribute('aria-label')).toBe('Search in the repository');
      expect(query('.search-bar__dropdown')).toBeNull();
    });

    it('says what it is for when the pointer is over it', () => {
      expect(query('.search-bar__field')!.getAttribute('title')).toBe(
        'Type the name of a file or folder to find it in the city.',
      );
    });

    it('opens when its field is clicked', () => {
      query<HTMLElement>('.search-bar__field')!.click();

      expect(document.activeElement).toBe(input());
      expect(isOpen()).toBe(true);
    });
  });

  describe('open', () => {
    beforeEach(() => {
      input().focus();
      fixture.detectChanges();
    });

    it('shows no list and no close button before something is typed', () => {
      expect(isOpen()).toBe(true);
      expect(query('.search-bar__dropdown')).toBeNull();
      expect(query('.search-bar__clear')).toBeNull();
      expect(query('.search-bar__icon')).not.toBeNull();
    });

    it('lists the files and folders whose name contains the query, in any case, folders first', () => {
      search('SERV');

      expect(shown()).toEqual([
        ['dir', 'services', '/src/services'],
        ['file', 'Search.service.ts', '/src/Search.service.ts'],
      ]);
    });

    it('orders the results of each kind by name', () => {
      search('main');

      expect(shown().map(([, name]) => name)).toEqual(['main.md', 'main.ts']);
    });

    it('tells screen readers that the field controls the results, and how many there are', () => {
      expect(input().getAttribute('aria-expanded')).toBe('false');
      expect(query('[role="status"]')!.textContent!.trim()).toBe('');

      search('main');

      const dropdown = query('.search-bar__dropdown')!;
      expect(input().getAttribute('aria-expanded')).toBe('true');
      expect(input().getAttribute('aria-controls')).toBe(dropdown.id);
      expect(dropdown.querySelectorAll('ul > li > .search-bar__result')).toHaveLength(2);
      expect(query('[role="status"]')!.textContent!.trim()).toBe('Results: 2');
    });

    it('counts every result, also those beyond the first ones shown', () => {
      shell.maxResults.set(2);

      search('s');

      expect(query('[role="status"]')!.textContent!.trim()).toBe('Results: 4');
    });

    it('matches names only, not paths', () => {
      search('docs');

      expect(query('.search-bar__empty')!.textContent!.trim()).toBe('No file or folder matches the search.');
    });

    it('shows the first results and how many more there are', () => {
      shell.maxResults.set(2);

      search('s');

      expect(shown().map(([, name]) => name)).toEqual(['services', 'src']);
      expect(query('.search-bar__more')!.textContent!.replace(/\s+/g, ' ').trim()).toBe('+2 more');
    });

    it('clears the query with its close button and stays open', async () => {
      search('main');

      query<HTMLButtonElement>('.search-bar__clear')!.click();
      await fixture.whenStable();

      expect(input().value).toBe('');
      expect(query('.search-bar__dropdown')).toBeNull();
      expect(query('.search-bar__clear')).toBeNull();
      expect(isOpen()).toBe(true);
    });

    it('shows a close button once something is typed', () => {
      search('main');

      expect(query('.search-bar__clear')!.classList).toContain('icon-btn--close');
    });

    it('closes when the focus leaves it', () => {
      shell.keyboard.set(true);

      query<HTMLButtonElement>('.elsewhere')!.focus();

      expect(isOpen()).toBe(false);
      expect(shell.keyboard()).toBe(false);
    });

    it('closes on Escape, which does not reach the city', () => {
      const cityKeydown = vi.fn();
      window.addEventListener('keydown', cityKeydown);

      const event = key(input(), 'Escape');
      window.removeEventListener('keydown', cityKeydown);

      expect(isOpen()).toBe(false);
      expect(document.activeElement).not.toBe(input());
      expect(event.defaultPrevented).toBe(true);
      expect(cityKeydown).not.toHaveBeenCalled();
    });
  });

  describe('choosing a result', () => {
    beforeEach(() => {
      search('main');
    });

    it('selects a clicked result, then clears the query and closes', async () => {
      shell.keyboard.set(true);

      results()[1].click();
      await fixture.whenStable();

      expect(shell.selected()).toBe('/src/main.ts');
      expect(shell.keyboard()).toBe(false);
      expect(input().value).toBe('');
      expect(isOpen()).toBe(false);
    });

    it('hovers the result under the pointer, ending keyboard navigation', () => {
      shell.keyboard.set(true);

      results()[0].dispatchEvent(new MouseEvent('mouseenter'));
      expect(shell.hovered()).toBe('/docs/main.md');
      expect(shell.keyboard()).toBe(false);

      results()[0].dispatchEvent(new MouseEvent('mouseleave'));
      expect(shell.hovered()).toBeNull();
    });

    it('stops hovering a clicked result, which disappears without the pointer leaving it', async () => {
      results()[0].dispatchEvent(new MouseEvent('mouseenter'));

      results()[0].click();
      await fixture.whenStable();

      expect(shell.hovered()).toBeNull();
    });

    it('stops hovering the results when they close', () => {
      results()[0].dispatchEvent(new MouseEvent('mouseenter'));

      key(input(), 'Escape');

      expect(shell.hovered()).toBeNull();
    });

    it('keeps a hover set elsewhere when the pointer leaves a result', () => {
      results()[0].dispatchEvent(new MouseEvent('mouseenter'));
      shell.hovered.set('/src');

      results()[0].dispatchEvent(new MouseEvent('mouseleave'));

      expect(shell.hovered()).toBe('/src');
    });

    it('marks the result selected or hovered elsewhere, such as in the city', () => {
      shell.selected.set('/docs/main.md');

      expect(
        results().map((result) => result.classList.contains('search-bar__result--active')),
      ).toEqual([true, false]);
    });

    it('ends keyboard navigation when the pointer is pressed in it', () => {
      shell.keyboard.set(true);

      query('.search-bar')!.dispatchEvent(new PointerEvent('pointerdown'));

      expect(shell.keyboard()).toBe(false);
    });
  });

  describe('keyboard', () => {
    beforeEach(() => {
      search('main');
    });

    it('moves through the results with the arrows, wrapping around', () => {
      key(input(), 'ArrowDown');
      expect(document.activeElement).toBe(results()[0]);
      expect(shell.hovered()).toBe('/docs/main.md');
      expect(shell.keyboard()).toBe(true);

      key(results()[0], 'ArrowDown');
      key(results()[1], 'ArrowDown');
      expect(document.activeElement).toBe(results()[0]);

      key(results()[0], 'ArrowUp');
      expect(document.activeElement).toBe(results()[1]);
    });

    it('goes to the last result with the up arrow from the field', () => {
      key(input(), 'ArrowUp');

      expect(document.activeElement).toBe(results()[1]);
    });

    it('stays open while moving through the results', () => {
      key(input(), 'ArrowDown');

      expect(isOpen()).toBe(true);
    });

    it('selects the first result with Enter in the field', () => {
      const event = key(input(), 'Enter');

      expect(shell.selected()).toBe('/docs/main.md');
      expect(event.defaultPrevented).toBe(true);
    });

    it('selects the focused result with Enter', () => {
      key(input(), 'ArrowUp');

      key(results()[1], 'Enter');

      expect(shell.selected()).toBe('/src/main.ts');
    });

    it('leaves Enter on the close button to the button', () => {
      const event = key(query<HTMLButtonElement>('.search-bar__clear')!, 'Enter');

      expect(event.defaultPrevented).toBe(false);
      expect(shell.selected()).toBeNull();
    });

    it('stops hovering a result when it loses the focus', () => {
      key(input(), 'ArrowDown');

      results()[0].dispatchEvent(new FocusEvent('focusout', { bubbles: true }));

      expect(shell.hovered()).toBeNull();
    });

    it('ignores the arrows and Enter without results', () => {
      search('zzz');

      const arrow = key(input(), 'ArrowDown');
      const enter = key(input(), 'Enter');

      expect(arrow.defaultPrevented).toBe(false);
      expect(enter.defaultPrevented).toBe(false);
      expect(shell.selected()).toBeNull();
    });

    it('ignores other keys', () => {
      const event = key(input(), 'a');

      expect(event.defaultPrevented).toBe(false);
      expect(isOpen()).toBe(true);
    });
  });
});
