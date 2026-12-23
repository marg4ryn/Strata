import { Component, computed, viewChild } from '@angular/core';
import type { TemplateRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, RouterOutlet, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { BreakpointObserver } from '@angular/cdk/layout';
import { OverlayContainer } from '@angular/cdk/overlay';
import { of } from 'rxjs';

import { getTranslocoModule } from '@app/core/transloco';
import { NavbarComponent } from './navbar.component';
import type { NavLinkGroup } from './navbar.component';

/** Like the analysis results shell: groups of links relative to the analysis route. */
@Component({
  imports: [NavbarComponent, RouterOutlet],
  template: `
    <app-navbar [groups]="groups()" />
    <ng-template #icon><svg class="icon"></svg></ng-template>
    <router-outlet />
  `,
})
class ShellComponent {
  private readonly icon = viewChild.required<TemplateRef<void>>('icon');

  readonly groups = computed<NavLinkGroup[]>(() => [
    {
      icon: this.icon(),
      labelKey: 'analysisResults.navbar.repository',
      links: [
        {
          labelKey: 'analysisResults.navbar.summary',
          path: 'summary',
          image: 'images/summary.svg',
        },
        { labelKey: 'analysisResults.navbar.fileTypes', path: 'code-city/file-types' },
      ],
    },
    {
      icon: this.icon(),
      labelKey: 'analysisResults.navbar.codeHealth',
      links: [{ labelKey: 'analysisResults.navbar.hotspots', path: 'code-city/hotspots' }],
    },
  ]);
}

@Component({ template: '' })
class PageComponent {}

describe('NavbarComponent', () => {
  let harness: RouterTestingHarness;

  async function open(url: string, { narrowScreen = false } = {}): Promise<void> {
    TestBed.configureTestingModule({
      imports: [NavbarComponent, getTranslocoModule()],
      providers: [
        provideRouter([
          {
            path: 'analysis/:id',
            component: ShellComponent,
            children: ['summary', 'code-city/file-types', 'code-city/hotspots', 'settings'].map(
              (path) => ({ path, component: PageComponent }),
            ),
          },
        ]),
        {
          provide: BreakpointObserver,
          useValue: { observe: () => of({ matches: narrowScreen, breakpoints: {} }) },
        },
      ],
    });
    harness = await RouterTestingHarness.create(url);
  }

  afterEach(() => {
    vi.useRealTimers();
  });

  function buttons(): HTMLButtonElement[] {
    return Array.from(harness.routeNativeElement!.querySelectorAll('.navbar__group-toggle'));
  }

  function menu(): HTMLElement | null {
    return TestBed.inject(OverlayContainer)
      .getContainerElement()
      .querySelector('.dropdown__panel-wrapper');
  }

  function menuLinks(): HTMLAnchorElement[] {
    return Array.from(menu()!.querySelectorAll('a'));
  }

  /** Which groups are underlined as the group of the current page. */
  function groupsMarked(): boolean[] {
    return Array.from(harness.routeNativeElement!.querySelectorAll('.navbar__group'), (group) =>
      group.classList.contains('navbar__group--active'),
    );
  }

  /** Which links have the accent color of an active link, not only of a hovered one. */
  function colored(elements: Element[]): boolean[] {
    return elements.map((element) => element.classList.contains('nav-link--active'));
  }

  function text(element: Element): string {
    return element.textContent!.trim();
  }

  function pointer(
    element: Element,
    type: 'pointerenter' | 'pointerleave',
    pointerType: 'mouse' | 'touch' = 'mouse',
  ): void {
    element.dispatchEvent(new PointerEvent(type, { pointerType, bubbles: true }));
    harness.detectChanges();
  }

  function after(ms: number): void {
    vi.advanceTimersByTime(ms);
    harness.detectChanges();
  }

  it('shows a menu button with the icon and the name of each group', async () => {
    await open('/analysis/a/summary');

    expect(buttons().map(text)).toEqual(['Repository', 'Code health']);
    expect(buttons().every((button) => button.querySelector('svg.icon'))).toBe(true);
    expect(buttons()[0].getAttribute('aria-haspopup')).toBe('menu');
    expect(buttons()[0].getAttribute('aria-expanded')).toBe('false');
    expect(buttons()[0].hasAttribute('aria-label')).toBe(false);
  });

  it('underlines the group of the current page, without coloring its name', async () => {
    await open('/analysis/a/code-city/hotspots');

    expect(groupsMarked()).toEqual([false, true]);
    expect(colored(buttons())).toEqual([false, false]);
  });

  it('opens the menu of a hovered group with links to its pages', async () => {
    await open('/analysis/a/code-city/hotspots');

    pointer(buttons()[0], 'pointerenter');

    expect(buttons()[0].getAttribute('aria-expanded')).toBe('true');
    expect(buttons()[0].classList).toContain('nav-link--active');
    expect(menuLinks().map((link) => [text(link), link.getAttribute('href')])).toEqual([
      ['Summary', '/analysis/a/summary'],
      ['File types', '/analysis/a/code-city/file-types'],
    ]);
  });

  it('shows the illustration of a page that has one next to its link', async () => {
    await open('/analysis/a/code-city/hotspots');

    pointer(buttons()[0], 'pointerenter');

    const images = menuLinks().map((link) => link.querySelector('img'));
    expect(images[0]!.getAttribute('src')).toBe('images/summary.svg');
    expect(images[0]!.getAttribute('alt')).toBe('');
    expect(images[1]).toBeNull();
  });

  it('marks the current page in the menu', async () => {
    await open('/analysis/a/code-city/file-types');

    pointer(buttons()[0], 'pointerenter');
    // RouterLinkActive marks the link in a change detection after the menu opens.
    await harness.fixture.whenStable();
    harness.detectChanges();

    expect(
      menuLinks().map((link) => link.classList.contains('navbar__dropdown-link--active')),
    ).toEqual([false, true]);
    expect(colored(menuLinks())).toEqual([false, false]);
  });

  it('goes to the page of a clicked link and marks its group', async () => {
    await open('/analysis/a/code-city/hotspots');
    pointer(buttons()[0], 'pointerenter');

    menuLinks()[1].click();
    await harness.fixture.whenStable();
    harness.detectChanges();

    expect(TestBed.inject(Router).url).toBe('/analysis/a/code-city/file-types');
    expect(groupsMarked()).toEqual([true, false]);
  });

  it('opens the menu on a tap, but not when a touch passes over the button', async () => {
    await open('/analysis/a/summary');

    pointer(buttons()[0], 'pointerenter', 'touch');
    expect(menu()).toBeNull();

    buttons()[0].click();
    harness.detectChanges();
    expect(menu()).not.toBeNull();
  });

  describe('after the pointer leaves', () => {
    beforeEach(async () => {
      await open('/analysis/a/summary');
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      pointer(buttons()[0], 'pointerenter');
    });

    it('closes the menu 200ms after the pointer leaves its button', () => {
      pointer(buttons()[0], 'pointerleave');

      after(199);
      expect(menu()).not.toBeNull();

      after(1);
      expect(menu()).toBeNull();
    });

    it('keeps the menu open when the pointer comes back to its button in time', () => {
      pointer(buttons()[0], 'pointerleave');
      after(100);
      pointer(buttons()[0], 'pointerenter');

      after(500);
      expect(menu()).not.toBeNull();
    });

    it('keeps the menu open while the pointer is in it, and closes it after it leaves', () => {
      pointer(buttons()[0], 'pointerleave');
      pointer(menu()!, 'pointerenter');

      after(500);
      expect(menu()).not.toBeNull();

      pointer(menu()!, 'pointerleave');
      after(200);
      expect(menu()).toBeNull();
    });

    it('keeps the menu open when a touch leaves the button or the menu', () => {
      pointer(buttons()[0], 'pointerleave', 'touch');
      pointer(menu()!, 'pointerenter', 'touch');
      pointer(menu()!, 'pointerleave', 'touch');

      after(500);
      expect(menu()).not.toBeNull();
    });
  });

  describe('on a narrow screen', () => {
    beforeEach(async () => {
      await open('/analysis/a/code-city/hotspots', { narrowScreen: true });
    });

    function burger(): HTMLButtonElement {
      return harness.routeNativeElement!.querySelector('.navbar__burger')!;
    }

    function currentPage(): string {
      return text(harness.routeNativeElement!.querySelector('.navbar__current')!);
    }

    function drawer(): HTMLElement | null {
      return TestBed.inject(OverlayContainer).getContainerElement().querySelector('.navbar-drawer');
    }

    function drawerLinks(): HTMLAnchorElement[] {
      return Array.from(drawer()!.querySelectorAll('a'));
    }

    async function settle(): Promise<void> {
      await harness.fixture.whenStable();
      harness.detectChanges();
    }

    async function openDrawer(): Promise<void> {
      burger().click();
      await settle();
    }

    it('shows a menu button and the name of the current page instead of the groups', () => {
      expect(buttons()).toEqual([]);
      expect(burger().getAttribute('aria-label')).toBe('Show all pages');
      expect(burger().getAttribute('aria-expanded')).toBe('false');
      expect(currentPage()).toBe('Hotspots');
    });

    it('opens the menu only once when its button is pressed again', async () => {
      await openDrawer();
      await openDrawer();

      expect(
        TestBed.inject(OverlayContainer).getContainerElement().querySelectorAll('.navbar-drawer'),
      ).toHaveLength(1);
      expect(burger().getAttribute('aria-expanded')).toBe('true');
    });

    it('names no page next to the menu button on a page the menu does not list', async () => {
      await TestBed.inject(Router).navigateByUrl('/analysis/a/settings');
      await settle();

      expect(harness.routeNativeElement!.querySelector('.navbar__current')).toBeNull();
    });

    it('opens a menu with all pages under the names of their groups', async () => {
      await openDrawer();

      expect(burger().getAttribute('aria-expanded')).toBe('true');
      expect(Array.from(drawer()!.querySelectorAll('h3'), text)).toEqual([
        'Repository',
        'Code health',
      ]);
      expect(drawerLinks().map((link) => [text(link), link.getAttribute('href')])).toEqual([
        ['Summary', '/analysis/a/summary'],
        ['File types', '/analysis/a/code-city/file-types'],
        ['Hotspots', '/analysis/a/code-city/hotspots'],
      ]);
      expect(drawerLinks().map((link) => link.getAttribute('aria-current'))).toEqual([
        null,
        null,
        'page',
      ]);
    });

    it('goes to a chosen page and closes the menu', async () => {
      await openDrawer();

      drawerLinks()[0].click();
      await settle();

      expect(TestBed.inject(Router).url).toBe('/analysis/a/summary');
      expect(drawer()).toBeNull();
      expect(burger().getAttribute('aria-expanded')).toBe('false');
      expect(currentPage()).toBe('Summary');
    });

    it('closes the menu with its close button', async () => {
      await openDrawer();

      drawer()!.querySelector<HTMLButtonElement>('.navbar-drawer__close')!.click();
      await settle();

      expect(drawer()).toBeNull();
    });

    it('closes the menu with Escape', async () => {
      await openDrawer();

      drawer()!.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }),
      );
      await settle();

      expect(drawer()).toBeNull();
    });

    it('closes the menu when the page changes by other means', async () => {
      await openDrawer();

      await TestBed.inject(Router).navigateByUrl('/analysis/a/summary');
      await settle();

      expect(drawer()).toBeNull();
    });
  });
});
