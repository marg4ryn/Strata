import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import { getTranslocoModule } from '@app/core/transloco';
import { SplitPaneComponent } from './split-pane.component';

const STORAGE_KEY = 'testLayout';

/** Reports a new size of what it observes only when told to. */
class FakeResizeObserver {
  static latest: FakeResizeObserver | null = null;

  observed: Element | null = null;
  disconnected = false;

  constructor(private readonly callback: ResizeObserverCallback) {
    FakeResizeObserver.latest = this;
  }

  observe(element: Element): void {
    this.observed = element;
  }

  disconnect(): void {
    this.disconnected = true;
  }

  resize(): void {
    this.callback([], this as unknown as ResizeObserver);
  }
}

/** A column of two lists beside a main content, as the pages use it. */
@Component({
  imports: [SplitPaneComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-split-pane
      [storageKey]="storageKey()"
      [upperNameKey]="upperNameKey()"
      lowerNameKey="analysisResults.codeCity.layout.explorer"
      upperInfoKey="analysisResults.hotspots.info"
      [stacked]="stacked()"
      [defaultSidebarWidth]="defaultSidebarWidth()"
      [maxSidebarWidth]="maxSidebarWidth()"
    >
      <p splitPaneUpper class="upper-list">Upper</p>
      <p splitPaneLower class="lower-list">Lower</p>
      <p splitPaneMain class="main">Main</p>
    </app-split-pane>
  `,
})
class HostComponent {
  readonly storageKey = signal(STORAGE_KEY);
  readonly upperNameKey = signal<string | null>('analysisResults.navbar.hotspots');
  readonly stacked = signal(false);
  readonly defaultSidebarWidth = signal(330);
  readonly maxSidebarWidth = signal(560);
}

describe('SplitPaneComponent', () => {
  let fixture: ComponentFixture<HostComponent>;

  beforeEach(() => {
    FakeResizeObserver.latest = null;
    vi.stubGlobal('ResizeObserver', FakeResizeObserver);
    TestBed.configureTestingModule({ imports: [getTranslocoModule()] });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  function open(stacked = false): void {
    fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.stacked.set(stacked);
    fixture.detectChanges();
  }

  function element(): HTMLElement {
    return fixture.nativeElement;
  }

  function pane(): HTMLElement {
    return element().querySelector('app-split-pane')!;
  }

  function handle(kind: 'sidebar' | 'panels'): HTMLElement {
    return element().querySelector(`.split-pane__resize-handle--${kind}`)!;
  }

  function press(kind: 'sidebar' | 'panels', key: string): void {
    handle(kind).dispatchEvent(new KeyboardEvent('keydown', { key }));
    fixture.detectChanges();
  }

  function layout(): { width: string; upper: string; lower: string } {
    const style = pane().style;
    return {
      width: style.getPropertyValue('--sidebar-width'),
      upper: style.getPropertyValue('--upper-panel-rows'),
      lower: style.getPropertyValue('--lower-panel-rows'),
    };
  }

  function saved(key = STORAGE_KEY): unknown {
    return JSON.parse(localStorage.getItem(key)!);
  }

  function panelNames(): string[] {
    return Array.from(element().querySelectorAll('.split-pane__panel-name-label'), (name) =>
      name.textContent!.trim(),
    );
  }

  function closedPanels(): number {
    return element().querySelectorAll('.split-pane__panel-content--hidden').length;
  }

  /** Whether projected content is in the page but hidden by the column. */
  function hidden(selector: string): boolean {
    const shown = element().querySelector(selector)!;
    return getComputedStyle(shown.closest('.split-pane__panel-content')!).display === 'none';
  }

  function openSidebarButton(): HTMLButtonElement | null {
    return element().querySelector('.split-pane__open-sidebar');
  }

  function sidebarShown(): boolean {
    return getComputedStyle(element().querySelector('.split-pane__sidebar')!).display !== 'none';
  }

  it('puts the upper and lower content in the panels and the main content beside them', () => {
    open();

    expect(element().querySelector('.split-pane__panel .upper-list')).not.toBeNull();
    expect(element().querySelector('.split-pane__panel .lower-list')).not.toBeNull();
    expect(element().querySelector('.split-pane__main .main')).not.toBeNull();
  });

  it('starts with the default width and halves the height between the panels', () => {
    open();

    expect(layout()).toEqual({ width: '330px', upper: '50fr', lower: '50fr' });
    expect(handle('sidebar').getAttribute('aria-label')).toBe(
      'Resize the column of panels, or close it',
    );
    expect(handle('panels').getAttribute('aria-label')).toBe(
      'Resize the panels against each other, or close one of them',
    );
  });

  it('sets the width and the share of the panels with the handles, and remembers them', () => {
    open();

    press('sidebar', 'ArrowRight');
    press('panels', 'ArrowUp');

    expect(layout()).toEqual({ width: '350px', upper: '45fr', lower: '55fr' });
    expect(saved()).toEqual({ sidebarWidth: 350, upperPanelShare: 45 });
  });

  it('starts with the remembered layout, kept within the limits', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ sidebarWidth: 9999, upperPanelShare: 30 }));

    open();

    expect(layout()).toEqual({ width: '560px', upper: '30fr', lower: '70fr' });
  });

  it('ignores a remembered layout it cannot read', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ sidebarWidth: 'wide' }));

    open();

    expect(layout()).toEqual({ width: '330px', upper: '50fr', lower: '50fr' });
  });

  it('starts at the width the page sets, and slides out and resets to it', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ sidebarWidth: 0 }));
    fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.defaultSidebarWidth.set(500);
    fixture.detectChanges();

    openSidebarButton()!.click();
    fixture.detectChanges();
    expect(layout().width).toBe('500px');

    press('sidebar', 'ArrowLeft');
    press('sidebar', 'Enter');
    expect(layout().width).toBe('500px');

    localStorage.clear();
    fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.defaultSidebarWidth.set(500);
    fixture.detectChanges();
    expect(layout().width).toBe('500px');
  });

  it('lets the page set the greatest width', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ sidebarWidth: 9999 }));
    fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.maxSidebarWidth.set(650);
    fixture.detectChanges();

    expect(layout().width).toBe('650px');
    expect(handle('sidebar').getAttribute('aria-valuemax')).toBe('650');
  });

  it('keeps the layout of each storage key apart', () => {
    localStorage.setItem('otherLayout', JSON.stringify({ sidebarWidth: 400, upperPanelShare: 30 }));
    open();
    press('sidebar', 'ArrowRight');

    fixture.componentInstance.storageKey.set('otherLayout');
    fixture.detectChanges();

    expect(layout()).toEqual({ width: '400px', upper: '30fr', lower: '70fr' });
    expect(saved()).toEqual({ sidebarWidth: 350, upperPanelShare: 50 });
  });

  it('closes the upper panel down to its name, hiding its content', () => {
    open();

    press('panels', 'Home');

    expect(layout()).toEqual({ width: '330px', upper: 'auto', lower: '1fr' });
    expect(panelNames()).toEqual(['Hotspots']);
    expect(element().querySelector('.split-pane__panel-name-label')!.getAttribute('title')).toBe(
      'Hotspots',
    );
    expect(element().querySelectorAll('.split-pane__panel-name app-info-tooltip').length).toBe(1);
    expect(hidden('.upper-list')).toBe(true);
    expect(hidden('.lower-list')).toBe(false);
  });

  it('closes the lower panel down to its name', () => {
    open();

    press('panels', 'End');

    expect(layout()).toEqual({ width: '330px', upper: '1fr', lower: 'auto' });
    expect(panelNames()).toEqual(['Repository explorer']);
    // The lower panel has no explanation, so its name stands alone.
    expect(element().querySelector('.split-pane__panel-name app-info-tooltip')).toBeNull();
    expect(hidden('.lower-list')).toBe(true);
    expect(hidden('.upper-list')).toBe(false);
  });

  it('closes a panel made smaller than its least size, and opens it when made larger', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ sidebarWidth: 300, upperPanelShare: 20 }));
    open();

    press('panels', 'ArrowUp');
    expect(closedPanels()).toBe(1);

    press('panels', 'ArrowDown');
    expect(closedPanels()).toBe(0);
    expect(layout()).toEqual({ width: '300px', upper: '20fr', lower: '80fr' });
  });

  it('shows a closed panel without a name when the page gives it none', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ sidebarWidth: 330, upperPanelShare: 0 }));
    fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.upperNameKey.set(null);
    fixture.detectChanges();

    expect(panelNames()).toEqual(['']);
    expect(closedPanels()).toBe(1);
  });

  it('moves the bar between the panels with the pointer, by the height of the column', () => {
    open();
    const sidebar = element().querySelector<HTMLElement>('.split-pane__sidebar')!;
    expect(FakeResizeObserver.latest!.observed).toBe(sidebar);

    Object.defineProperty(sidebar, 'clientHeight', { value: 400 });
    FakeResizeObserver.latest!.resize();
    fixture.detectChanges();
    const bar = handle('panels');
    bar.dispatchEvent(new PointerEvent('pointerdown', { button: 0, clientY: 100 }));
    bar.dispatchEvent(new PointerEvent('pointermove', { clientY: 140 }));
    bar.dispatchEvent(new PointerEvent('pointerup', { clientY: 140 }));
    fixture.detectChanges();

    expect(layout()).toEqual({ width: '330px', upper: '60fr', lower: '40fr' });
  });

  it('stops watching the height of the column when it goes away', () => {
    open();

    fixture.destroy();

    expect(FakeResizeObserver.latest!.disconnected).toBe(true);
  });

  it('opens a closed panel when the panels are set back to halves', () => {
    open();
    press('panels', 'End');

    press('panels', 'Enter');

    expect(panelNames()).toEqual([]);
    expect(layout()).toEqual({ width: '330px', upper: '50fr', lower: '50fr' });
  });

  it('remembers a closed panel', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ upperPanelShare: 0 }));

    open();

    expect(panelNames()).toEqual(['Hotspots']);
  });

  it('shows the column without the button that slides it out', () => {
    open();

    expect(sidebarShown()).toBe(true);
    expect(openSidebarButton()).toBeNull();
  });

  it('closes the column made narrower than its least width, keeping its panels', () => {
    open();

    press('sidebar', 'Home');

    expect(sidebarShown()).toBe(false);
    expect(element().querySelector('.upper-list')).not.toBeNull();
    expect(openSidebarButton()!.getAttribute('aria-label')).toBe('Show the column of panels');
  });

  it('slides the closed column out as wide as at first with the button', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ sidebarWidth: 0 }));
    open();
    expect(sidebarShown()).toBe(false);

    openSidebarButton()!.click();
    fixture.detectChanges();

    expect(sidebarShown()).toBe(true);
    expect(openSidebarButton()).toBeNull();
    expect(layout().width).toBe('330px');
  });

  it('stacks the panels without closing anything', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ sidebarWidth: 0, upperPanelShare: 0 }));

    open(true);

    expect(pane().classList).toContain('split-pane--stacked');
    expect(sidebarShown()).toBe(true);
    expect(openSidebarButton()).toBeNull();
    expect(panelNames()).toEqual([]);
  });
});
