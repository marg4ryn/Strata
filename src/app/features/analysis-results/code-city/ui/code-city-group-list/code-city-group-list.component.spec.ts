import { Component, signal } from '@angular/core';
import type { ResourceRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import { getTranslocoModule } from '@app/core/transloco';
import { CodeCityGroupListComponent } from './code-city-group-list.component';
import type { CodeCityGroupItem } from './code-city-group-list.component';

const GROUPS: CodeCityGroupItem[] = [
  { key: 'TypeScript', name: 'TypeScript', value: 12, color: '#3178c6' },
  {
    key: 'young',
    name: 'young',
    nameKey: 'analysisResults.codeStability.young',
    value: 3,
    color: '#1e90ff',
  },
];

/** Data that has loaded; the loading and error states are tested with the sidebar resource. */
const LOADED = {
  isLoading: () => false,
  error: () => undefined,
  hasValue: () => true,
  reload: () => false,
} as unknown as ResourceRef<unknown>;

/** Like a Code City page: it keeps the active group, to highlight its files in the city. */
@Component({
  imports: [CodeCityGroupListComponent],
  template: `<app-code-city-group-list
    titleKey="analysisResults.fileTypes.title"
    [items]="items"
    [data]="data"
    [(selectedGroup)]="selectedGroup"
    [(hoveredGroup)]="hoveredGroup"
  />`,
})
class PageComponent {
  readonly items = GROUPS;
  readonly data = LOADED;
  readonly selectedGroup = signal<string | null>(null);
  readonly hoveredGroup = signal<string | null>(null);
}

describe('CodeCityGroupListComponent', () => {
  let fixture: ComponentFixture<PageComponent>;
  let page: PageComponent;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [getTranslocoModule()] });
    fixture = TestBed.createComponent(PageComponent);
    page = fixture.componentInstance;
  });

  function render(): HTMLElement {
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  function buttons(): HTMLButtonElement[] {
    return Array.from(render().querySelectorAll('.feature-list__item'));
  }

  function text(element: Element, selector: string): string {
    return element.querySelector(selector)!.textContent!.trim();
  }

  function shown() {
    return buttons().map((button) => ({
      name: text(button, '.feature-list__name'),
      value: text(button, '.feature-list__value'),
      active: button.classList.contains('feature-list__item--active'),
      pressed: button.getAttribute('aria-pressed'),
    }));
  }

  it('lists the groups under the title, translating the names that need it', () => {
    expect(text(render(), 'h3')).toBe('File types');
    expect(shown().map(({ name, value }) => [name, value])).toEqual([
      ['TypeScript', '12'],
      ['Young', '3'],
    ]);
  });

  it('shows the full name of a group on hover, translated when it needs it', () => {
    expect(
      buttons().map((button) => button.querySelector('.feature-list__name')!.getAttribute('title')),
    ).toEqual(['TypeScript', 'Young']);
  });

  it('shows each group in its full color', () => {
    const swatch = buttons()[0].querySelector<HTMLElement>('.feature-list__color')!;

    expect(swatch.style.getPropertyValue('--color')).toBe('#3178c6');
    expect(swatch.style.getPropertyValue('--intensity')).toBe('2');
  });

  it('makes the group under the pointer active until the pointer leaves it', () => {
    buttons()[0].dispatchEvent(new MouseEvent('mouseenter'));

    expect(page.hoveredGroup()).toBe('TypeScript');
    expect(shown()[0].active).toBe(true);

    buttons()[0].dispatchEvent(new MouseEvent('mouseleave'));

    expect(page.hoveredGroup()).toBeNull();
    expect(shown()[0].active).toBe(false);
  });

  it('makes the group focused with the keyboard active until it loses focus', () => {
    buttons()[1].dispatchEvent(new FocusEvent('focus'));

    expect(page.hoveredGroup()).toBe('young');

    buttons()[1].dispatchEvent(new FocusEvent('blur'));

    expect(page.hoveredGroup()).toBeNull();
  });

  it('keeps a hover set since on another group when the pointer leaves one', () => {
    buttons()[0].dispatchEvent(new MouseEvent('mouseenter'));
    buttons()[1].dispatchEvent(new FocusEvent('focus'));

    buttons()[0].dispatchEvent(new MouseEvent('mouseleave'));

    expect(page.hoveredGroup()).toBe('young');
  });

  it('keeps a clicked group active, until it is clicked again', () => {
    buttons()[0].click();

    expect(page.selectedGroup()).toBe('TypeScript');
    expect(shown().map(({ active, pressed }) => [active, pressed])).toEqual([
      [true, 'true'],
      [false, 'false'],
    ]);

    buttons()[1].click();

    expect(page.selectedGroup()).toBe('young');

    buttons()[1].click();

    expect(page.selectedGroup()).toBeNull();
  });

  describe('letting the kept group go', () => {
    beforeEach(() => {
      buttons()[0].click();
    });

    function clickAt(target: Element, from: [number, number], to: [number, number]): void {
      target.dispatchEvent(
        new PointerEvent('pointerdown', { bubbles: true, clientX: from[0], clientY: from[1] }),
      );
      target.dispatchEvent(
        new MouseEvent('click', { bubbles: true, detail: 1, clientX: to[0], clientY: to[1] }),
      );
    }

    it('lets it go on a click anywhere else, such as in the city', () => {
      clickAt(document.body, [10, 10], [12, 11]);

      expect(page.selectedGroup()).toBeNull();
    });

    it('lets it go on a click in the list outside the groups, such as on its title', () => {
      clickAt(render().querySelector('h3')!, [10, 10], [10, 10]);

      expect(page.selectedGroup()).toBeNull();
    });

    it('keeps it after a drag, such as turning the city', () => {
      clickAt(document.body, [10, 10], [40, 10]);

      expect(page.selectedGroup()).toBe('TypeScript');
    });

    it('lets it go on Escape', () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

      expect(page.selectedGroup()).toBeNull();
    });

    it('keeps it on other keys', () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));

      expect(page.selectedGroup()).toBe('TypeScript');
    });
  });
});
