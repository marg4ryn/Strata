import { Component, inject, signal } from '@angular/core';
import type { ResourceRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import { getTranslocoModule } from '@app/core/transloco';
import { CodeCityStateService } from '../../data-access/code-city-state/code-city-state.service';
import { CodeCityListComponent } from './code-city-list.component';
import type { CodeCityListItem } from './code-city-list.component';

const ITEMS: CodeCityListItem[] = [
  { path: 'src/main.ts', name: 'main.ts', value: 0.42, color: '#ff0000', colorIntensity: 0.3 },
  { path: 'src/app.ts', name: 'app.ts', value: 0.075, color: '#00ff00', colorIntensity: 0.1 },
];

/** Data that has loaded; the loading and error states are tested with the sidebar resource. */
const LOADED = {
  isLoading: () => false,
  error: () => undefined,
  hasValue: () => true,
  reload: () => false,
} as unknown as ResourceRef<unknown>;

/** Like a Code City page: the list shares the selection and the hover of the shell. */
@Component({
  imports: [CodeCityListComponent],
  providers: [CodeCityStateService],
  template: `<app-code-city-list
    titleKey="analysisResults.hotspots.title"
    [infoKey]="infoKey()"
    [valueIsPercent]="valueIsPercent()"
    [items]="items()"
    [data]="data"
  />`,
})
class PageComponent {
  readonly state = inject(CodeCityStateService);
  readonly infoKey = signal<string | undefined>('analysisResults.hotspots.info');
  readonly valueIsPercent = signal(true);
  readonly items = signal<readonly CodeCityListItem[]>(ITEMS);
  readonly data = LOADED;
}

describe('CodeCityListComponent', () => {
  let fixture: ComponentFixture<PageComponent>;
  let state: CodeCityStateService;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [getTranslocoModule()] });
    fixture = TestBed.createComponent(PageComponent);
    state = fixture.componentInstance.state;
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

  it('shows the title with its explanation, when there is one', () => {
    expect(text(render(), 'h3')).toBe('Hotspots');
    expect(render().querySelector('app-info-tooltip')).not.toBeNull();

    fixture.componentInstance.infoKey.set(undefined);

    expect(render().querySelector('app-info-tooltip')).toBeNull();
  });

  it('lists the files with their values as whole percentages', () => {
    expect(shown().map(({ name, value }) => [name, value])).toEqual([
      ['main.ts', '42%'],
      ['app.ts', '8%'],
    ]);
  });

  it('lists plain values with up to two decimals', () => {
    fixture.componentInstance.valueIsPercent.set(false);
    fixture.componentInstance.items.set([{ ...ITEMS[0], value: 1234.567 }]);

    expect(shown()[0].value).toBe('1,234.57');
  });

  it('shows the full name of a file on hover, as a long one is cut', () => {
    expect(buttons()[0].querySelector('.feature-list__name')!.getAttribute('title')).toBe(
      'main.ts',
    );
  });

  it('shows the color each file has in the city', () => {
    const swatch = buttons()[0].querySelector<HTMLElement>('.feature-list__color')!;

    expect(swatch.style.getPropertyValue('--color')).toBe('#ff0000');
    expect(swatch.style.getPropertyValue('--intensity')).toBe('0.6');
  });

  it('shows that there is no data for no files', () => {
    fixture.componentInstance.items.set([]);

    expect(text(render(), '.feature-list__empty')).toBe('No data to display');
  });

  it('selects a clicked file, which ends keyboard navigation', () => {
    state.keyboardNavigationActive.set(true);

    buttons()[1].click();

    expect(state.selectedNodePath()).toBe('src/app.ts');
    expect(state.keyboardNavigationActive()).toBe(false);
    expect(shown().map(({ active, pressed }) => [active, pressed])).toEqual([
      [false, 'false'],
      [true, 'true'],
    ]);
  });

  it('hovers the file under the pointer until the pointer leaves it', () => {
    state.keyboardNavigationActive.set(true);

    buttons()[0].dispatchEvent(new MouseEvent('mouseenter'));

    expect(state.hoveredNodePath()).toBe('src/main.ts');
    expect(state.keyboardNavigationActive()).toBe(false);
    expect(shown()[0].active).toBe(true);

    buttons()[0].dispatchEvent(new MouseEvent('mouseleave'));

    expect(state.hoveredNodePath()).toBeNull();
  });

  it('hovers the file focused with the keyboard until it loses focus', () => {
    buttons()[0].dispatchEvent(new FocusEvent('focus'));

    expect(state.hoveredNodePath()).toBe('src/main.ts');
    expect(state.keyboardNavigationActive()).toBe(true);

    buttons()[0].dispatchEvent(new FocusEvent('blur'));

    expect(state.hoveredNodePath()).toBeNull();
  });

  describe('scrolling to the selected file', () => {
    let scrolled: HTMLElement[];
    let options: ScrollIntoViewOptions[];

    beforeEach(() => {
      scrolled = [];
      options = [];
      vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (
        this: HTMLElement,
        option?: boolean | ScrollIntoViewOptions,
      ) {
        scrolled.push(this);
        options.push(option as ScrollIntoViewOptions);
      });
    });

    afterEach(() => {
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    });

    function prefersReducedMotion(reduce: boolean): void {
      vi.stubGlobal(
        'matchMedia',
        vi.fn((query: string) => ({
          matches: reduce && query === '(prefers-reduced-motion: reduce)',
        })),
      );
    }

    function names(): string[] {
      return scrolled.map((element) => text(element, '.feature-list__name'));
    }

    it('smoothly brings into view a file selected elsewhere, such as in the city', () => {
      prefersReducedMotion(false);
      render();

      state.selectedNodePath.set('src/app.ts');
      render();

      expect(names()).toEqual(['app.ts']);
      expect(options).toEqual([{ block: 'nearest', behavior: 'smooth' }]);
    });

    it('jumps without animation when the user prefers reduced motion', () => {
      prefersReducedMotion(true);
      render();

      state.selectedNodePath.set('src/app.ts');
      render();

      expect(options).toEqual([{ block: 'nearest', behavior: 'auto' }]);
    });

    it('brings a file clicked in the list into view without moving the focus', () => {
      buttons()[1].click();
      render();

      expect(names()).toEqual(['app.ts']);
      expect(document.activeElement).toBe(document.body);
    });

    it('brings into view a file selected before the items arrive', () => {
      fixture.componentInstance.items.set([]);
      state.selectedNodePath.set('src/app.ts');
      render();

      expect(scrolled).toEqual([]);

      fixture.componentInstance.items.set(ITEMS);
      render();

      expect(names()).toEqual(['app.ts']);
    });

    it('does not scroll for a file that is not in the list, or for no selection', () => {
      state.selectedNodePath.set('src/other.ts');
      render();
      state.selectedNodePath.set(null);
      render();

      expect(scrolled).toEqual([]);
    });

    it('does not scroll for a hovered file', () => {
      render();

      state.hoveredNodePath.set('src/app.ts');
      render();

      expect(scrolled).toEqual([]);
    });
  });

  it('marks the files selected or hovered elsewhere, such as in the city', () => {
    state.selectedNodePath.set('src/main.ts');
    state.hoveredNodePath.set('src/app.ts');

    expect(shown().map(({ active, pressed }) => [active, pressed])).toEqual([
      [true, 'true'],
      [true, 'false'],
    ]);
  });
});
