import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import { getTranslocoModule } from '@app/core/transloco';
import { AnalysisResultsFacade } from '../../../../analysis-results.facade';
import type { Hotspot } from '../../../../models/hotspots.model';
import { CodeCityStateService } from '../../../data-access/code-city-state/code-city-state.service';
import { HOTSPOT_COLOR } from '../../../utils/top-hotspots/top-hotspots.utils';
import { HotspotsComponent } from './hotspots.component';

/** 14 files, so the 15% shown are the three most likely to be a hotspot. */
const HOTSPOTS: Hotspot[] = [
  { path: 'README.md', normalizedValue: 0.1 },
  ...Array.from({ length: 11 }, (_, i) => ({ path: `src/rest/f${i}.ts`, normalizedValue: 0.05 })),
  { path: 'src/core/engine.ts', normalizedValue: 0.9 },
  { path: 'src\\legacy\\parser.ts', normalizedValue: 0.5 },
];

/** Like the Code City shell: it shares its state with the page and shows its sidebar template. */
@Component({
  imports: [HotspotsComponent, NgTemplateOutlet],
  providers: [CodeCityStateService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (open()) {
      <app-hotspots [id]="id()" />
    }
    <div class="sidebar"><ng-container [ngTemplateOutlet]="state.template()" /></div>`,
})
class ShellComponent {
  readonly state = inject(CodeCityStateService);
  readonly id = signal('analysis-1');
  readonly open = signal(true);
}

/**
 * The page is rendered with its real list, inside a shell that shows its sidebar template. Only
 * the facade is faked.
 */
describe('HotspotsComponent', () => {
  let fixture: ComponentFixture<ShellComponent>;
  let state: CodeCityStateService;
  let getHotspots: ReturnType<typeof vi.fn<(id: string) => Promise<Hotspot[]>>>;

  beforeEach(() => {
    getHotspots = vi.fn(async () => HOTSPOTS);

    TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
      providers: [{ provide: AnalysisResultsFacade, useValue: { getHotspots } }],
    });
  });

  afterEach(() => {
    fixture.destroy();
  });

  /** Opens the page and waits until its data has loaded or failed. */
  async function open(): Promise<void> {
    fixture = TestBed.createComponent(ShellComponent);
    state = fixture.componentInstance.state;
    await settle();
  }

  async function settle(): Promise<void> {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function sidebar(): HTMLElement {
    return fixture.nativeElement.querySelector('.sidebar');
  }

  function text(element: Element | null): string | null {
    return element?.textContent?.replace(/\s+/g, ' ').trim() ?? null;
  }

  function items(): HTMLButtonElement[] {
    return Array.from(sidebar().querySelectorAll('.feature-list__item'));
  }

  /** The files listed in the sidebar, with their values and colors. */
  function listed() {
    return items().map((item) => {
      const swatch = item.querySelector<HTMLElement>('.feature-list__color')!;
      return {
        name: text(item.querySelector('.feature-list__name')),
        value: text(item.querySelector('.feature-list__value')),
        color: swatch.style.getPropertyValue('--color'),
        intensity: Number(swatch.style.getPropertyValue('--intensity')),
      };
    });
  }

  it('loads the hotspots of the analysis into the sidebar, under their title', async () => {
    await open();

    expect(getHotspots).toHaveBeenCalledWith('analysis-1');
    expect(text(sidebar().querySelector('h3'))).toBe('Hotspots');
    expect(sidebar().querySelector('app-info-tooltip')).not.toBeNull();
  });

  it('lists the 15% of files most likely to be a hotspot, most likely first', async () => {
    await open();

    expect(listed().map(({ name, value }) => [name, value])).toEqual([
      ['engine.ts', '90%'],
      ['parser.ts', '50%'],
      ['README.md', '10%'],
    ]);
  });

  it('colors the listed files in the city, the less likely the fainter', async () => {
    await open();

    expect(state.colorData()).toEqual([
      { path: 'src/core/engine.ts', color: HOTSPOT_COLOR, intensity: 1 },
      { path: 'src\\legacy\\parser.ts', color: HOTSPOT_COLOR, intensity: expect.closeTo(0.55) },
      { path: 'README.md', color: HOTSPOT_COLOR, intensity: expect.closeTo(0.1) },
    ]);
  });

  it('shows each file in the list in its color in the city', async () => {
    await open();

    expect(listed().map(({ color, intensity }) => [color, intensity])).toEqual([
      ['#bf1b1b', 2],
      ['#bf1b1b', expect.closeTo(1.1)],
      ['#bf1b1b', expect.closeTo(0.2)],
    ]);
  });

  it('colors files as likely as each other in full', async () => {
    getHotspots.mockResolvedValue([
      { path: 'a.ts', normalizedValue: 0.3 },
      { path: 'b.ts', normalizedValue: 0.3 },
      ...Array.from({ length: 10 }, (_, i) => ({ path: `c${i}.ts`, normalizedValue: 0.3 })),
    ]);

    await open();

    expect(state.colorData().map(({ path, intensity }) => [path, intensity])).toEqual([
      ['a.ts', 1],
      ['b.ts', 1],
    ]);
  });

  it('shows that there is no data, and colors nothing, for an analysis without files', async () => {
    getHotspots.mockResolvedValue([]);

    await open();

    expect(text(sidebar().querySelector('.feature-list__empty'))).toBe('No data to display');
    expect(state.colorData()).toEqual([]);
  });

  it('lists and colors nothing while the hotspots load', async () => {
    getHotspots.mockReturnValue(new Promise(() => {}));

    fixture = TestBed.createComponent(ShellComponent);
    state = fixture.componentInstance.state;
    fixture.detectChanges();

    expect(items()).toEqual([]);
    expect(state.colorData()).toEqual([]);
  });

  it('shows an error, and colors nothing, when the hotspots fail to load, until a retry', async () => {
    getHotspots.mockRejectedValueOnce(new Error('offline'));

    await open();

    expect(text(sidebar().querySelector('[role="alert"] span'))).toBe('Could not load the data.');
    expect(state.colorData()).toEqual([]);

    sidebar().querySelector<HTMLButtonElement>('[role="alert"] button')!.click();
    await settle();

    expect(getHotspots).toHaveBeenCalledTimes(2);
    expect(listed()).toHaveLength(3);
    expect(state.colorData()).toHaveLength(3);
  });

  it('loads the hotspots of another analysis when the analysis changes', async () => {
    await open();
    getHotspots.mockResolvedValue([{ path: 'lib/other.ts', normalizedValue: 0.7 }]);

    fixture.componentInstance.id.set('analysis-2');
    await settle();

    expect(getHotspots).toHaveBeenLastCalledWith('analysis-2');
    expect(listed().map(({ name }) => name)).toEqual(['other.ts']);
    expect(state.colorData()).toEqual([
      { path: 'lib/other.ts', color: HOTSPOT_COLOR, intensity: 1 },
    ]);
  });

  it('takes its colors and its sidebar away from the city when it is closed', async () => {
    await open();

    fixture.componentInstance.open.set(false);
    await settle();

    expect(state.colorData()).toEqual([]);
    expect(state.template()).toBeNull();
    expect(sidebar().querySelector('app-code-city-list')).toBeNull();
  });
});
