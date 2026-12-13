import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import { getTranslocoModule } from '@app/core/transloco';
import { AnalysisResultsFacade } from '../../../../analysis-results.facade';
import type { CodeAgeDetails } from '../../../../models/code-age.model';
import { CodeCityStateService } from '../../../data-access/code-city-state/code-city-state.service';
import { CODE_AGE_COLOR, CodeAgeComponent } from './code-age.component';

/** Changed 10 to 210 days ago, in no particular order. */
const FILES: CodeAgeDetails[] = [
  { path: 'src/old.ts', codeAgeDays: 210, normalizedValue: 1 },
  { path: 'src\\core\\new.ts', codeAgeDays: 10, normalizedValue: 0 },
  { path: 'README.md', codeAgeDays: 110, normalizedValue: 0.5 },
];

/** Like the Code City shell: it shares its state with the page and shows its sidebar template. */
@Component({
  imports: [CodeAgeComponent, NgTemplateOutlet],
  providers: [CodeCityStateService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (open()) {
      <app-code-age [id]="id()" />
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
describe('CodeAgeComponent', () => {
  let fixture: ComponentFixture<ShellComponent>;
  let state: CodeCityStateService;
  let getCodeAgeDetails: ReturnType<typeof vi.fn<(id: string) => Promise<CodeAgeDetails[]>>>;

  beforeEach(() => {
    getCodeAgeDetails = vi.fn(async () => FILES);

    TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
      providers: [{ provide: AnalysisResultsFacade, useValue: { getCodeAgeDetails } }],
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

  it('loads the files of the analysis into the sidebar, under its title', async () => {
    await open();

    expect(getCodeAgeDetails).toHaveBeenCalledWith('analysis-1');
    expect(text(sidebar().querySelector('h3'))).toBe('Code age (days)');
    expect(sidebar().querySelector('app-info-tooltip')).not.toBeNull();
  });

  it('lists the files with the days since their last change, the most recently changed first', async () => {
    await open();

    expect(listed().map(({ name, value }) => [name, value])).toEqual([
      ['new.ts', '10'],
      ['README.md', '110'],
      ['old.ts', '210'],
    ]);
  });

  it('lists the 50 most recently changed files, but colors every file in the city', async () => {
    const many = Array.from({ length: 60 }, (_, i) => ({
      path: `f${String(i).padStart(2, '0')}.ts`,
      codeAgeDays: i,
      normalizedValue: 0,
    }));
    getCodeAgeDetails.mockResolvedValue(many);
    await open();

    expect(listed()).toHaveLength(50);
    expect(listed().at(-1)!.name).toBe('f49.ts');
    expect(state.colorData()).toHaveLength(60);
  });

  it('colors every file in the city blue, the more recently changed the stronger', async () => {
    await open();

    expect(state.colorData()).toEqual([
      { path: 'src\\core\\new.ts', color: CODE_AGE_COLOR, intensity: 0.5 },
      { path: 'README.md', color: CODE_AGE_COLOR, intensity: expect.closeTo(0.275) },
      { path: 'src/old.ts', color: CODE_AGE_COLOR, intensity: expect.closeTo(0.05) },
    ]);
  });

  it('shows each file in the list in its color in the city', async () => {
    await open();

    expect(listed().map(({ color, intensity }) => [color, intensity])).toEqual([
      ['#1e90ff', 1],
      ['#1e90ff', expect.closeTo(0.55)],
      ['#1e90ff', expect.closeTo(0.1)],
    ]);
  });

  it('lists files changed on the same day by name, and colors files of one age in full', async () => {
    getCodeAgeDetails.mockResolvedValue([
      { path: 'b.ts', codeAgeDays: 30, normalizedValue: 0 },
      { path: 'a.ts', codeAgeDays: 30, normalizedValue: 0 },
    ]);

    await open();

    expect(listed().map(({ name }) => name)).toEqual(['a.ts', 'b.ts']);
    expect(state.colorData().map(({ intensity }) => intensity)).toEqual([0.5, 0.5]);
  });

  it('shows that there is no data, and colors nothing, for an analysis without files', async () => {
    getCodeAgeDetails.mockResolvedValue([]);

    await open();

    expect(text(sidebar().querySelector('.feature-list__empty'))).toBe('No data to display');
    expect(state.colorData()).toEqual([]);
  });

  it('lists and colors nothing while the files load', async () => {
    getCodeAgeDetails.mockReturnValue(new Promise(() => {}));

    fixture = TestBed.createComponent(ShellComponent);
    state = fixture.componentInstance.state;
    fixture.detectChanges();

    expect(items()).toEqual([]);
    expect(state.colorData()).toEqual([]);
  });

  it('shows an error, and colors nothing, when the files fail to load, until a retry', async () => {
    getCodeAgeDetails.mockRejectedValueOnce(new Error('offline'));

    await open();

    expect(text(sidebar().querySelector('[role="alert"] span'))).toBe('Could not load the data.');
    expect(state.colorData()).toEqual([]);

    sidebar().querySelector<HTMLButtonElement>('[role="alert"] button')!.click();
    await settle();

    expect(getCodeAgeDetails).toHaveBeenCalledTimes(2);
    expect(listed()).toHaveLength(3);
    expect(state.colorData()).toHaveLength(3);
  });

  it('loads the files of another analysis when the analysis changes', async () => {
    await open();
    getCodeAgeDetails.mockResolvedValue([
      { path: 'lib/other.ts', codeAgeDays: 400, normalizedValue: 1 },
    ]);

    fixture.componentInstance.id.set('analysis-2');
    await settle();

    expect(getCodeAgeDetails).toHaveBeenLastCalledWith('analysis-2');
    expect(listed().map(({ name, value }) => [name, value])).toEqual([['other.ts', '400']]);
    expect(state.colorData()).toEqual([
      { path: 'lib/other.ts', color: CODE_AGE_COLOR, intensity: 0.5 },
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
