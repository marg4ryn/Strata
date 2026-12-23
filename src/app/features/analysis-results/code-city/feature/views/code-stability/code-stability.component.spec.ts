import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { getTranslocoModule } from '@app/core/transloco';
import { AnalysisResultsFacade } from '../../../../analysis-results.facade';
import type { CodeAgeDetails } from '../../../../models/code-age.model';
import { CodeCityStateService } from '../../../data-access/code-city-state/code-city-state.service';
import { CODE_AGE_COLORS } from '../../../utils/code-age-category/code-age-category.utils';
import { CodeStabilityComponent } from './code-stability.component';

/** Two young files, one maturing and one stable, with the category boundaries at 90 and 365 days. */
const FILES: CodeAgeDetails[] = [
  { path: 'src/new.ts', codeAgeDays: 0, normalizedValue: 0 },
  { path: 'src/recent.ts', codeAgeDays: 90, normalizedValue: 0.1 },
  { path: 'src/maturing.ts', codeAgeDays: 365, normalizedValue: 0.5 },
  { path: 'src/stable.ts', codeAgeDays: 366, normalizedValue: 1 },
];

/** Like the Code City shell: it shares its state with the page and shows its sidebar template. */
@Component({
  imports: [CodeStabilityComponent, NgTemplateOutlet],
  providers: [CodeCityStateService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (open()) {
      <app-code-stability [id]="id()" [category]="category()" />
    }
    <div class="sidebar"><ng-container [ngTemplateOutlet]="state.template()" /></div>`,
})
class ShellComponent {
  readonly state = inject(CodeCityStateService);
  readonly id = signal('analysis-1');
  readonly open = signal(true);
  readonly category = signal<string | undefined>(undefined);
}

/**
 * The page is rendered inside a shell that shows its sidebar template. Only the facade is faked.
 */
describe('CodeStabilityComponent', () => {
  let fixture: ComponentFixture<ShellComponent>;
  let state: CodeCityStateService;
  let getCodeAgeDetails: ReturnType<typeof vi.fn<(id: string) => Promise<CodeAgeDetails[]>>>;

  beforeEach(() => {
    getCodeAgeDetails = vi.fn(async () => FILES);

    TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
      providers: [
        provideRouter([]),
        { provide: AnalysisResultsFacade, useValue: { getCodeAgeDetails } },
      ],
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

  /** The categories listed in the sidebar, with their file counts. */
  function listed(): [string | null, string | null][] {
    return Array.from(sidebar().querySelectorAll('.feature-list__item'), (item) => [
      text(item.querySelector('.feature-list__name')),
      text(item.querySelector('.feature-list__value')),
    ]);
  }

  it('loads the files of the analysis into the sidebar, under its title', async () => {
    await open();

    expect(getCodeAgeDetails).toHaveBeenCalledWith('analysis-1');
    expect(text(sidebar().querySelector('h3'))).toBe('Code stability');
    expect(sidebar().querySelector('app-info-tooltip')).not.toBeNull();
  });

  it('counts the files in each category', async () => {
    await open();

    expect(listed()).toEqual([
      ['Young', '2'],
      ['Maturing', '1'],
      ['Stable', '1'],
    ]);
  });

  it('shows each category in its color in the city', async () => {
    await open();

    const colors = Array.from(
      sidebar().querySelectorAll<HTMLElement>('.feature-list__color'),
      (swatch) => swatch.style.getPropertyValue('--color'),
    );
    expect(colors).toEqual(['#1e90ff', '#bf1b1b', '#22c55e']);
  });

  it('colors every file in the city by its category', async () => {
    await open();

    expect(state.colorData()).toEqual([
      { path: 'src/new.ts', color: CODE_AGE_COLORS.young, intensity: 1 },
      { path: 'src/recent.ts', color: CODE_AGE_COLORS.young, intensity: 1 },
      { path: 'src/maturing.ts', color: CODE_AGE_COLORS.mid, intensity: 1 },
      { path: 'src/stable.ts', color: CODE_AGE_COLORS.old, intensity: 1 },
    ]);
  });

  it('lists every category with no files, and colors nothing, for an analysis without files', async () => {
    getCodeAgeDetails.mockResolvedValue([]);

    await open();

    expect(listed()).toEqual([
      ['Young', '0'],
      ['Maturing', '0'],
      ['Stable', '0'],
    ]);
    expect(state.colorData()).toEqual([]);
  });

  it('lists and colors nothing while the files load', async () => {
    getCodeAgeDetails.mockReturnValue(new Promise(() => {}));

    fixture = TestBed.createComponent(ShellComponent);
    state = fixture.componentInstance.state;
    fixture.detectChanges();

    expect(listed()).toEqual([]);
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
    expect(state.colorData()).toHaveLength(4);
  });

  it('loads the files of another analysis when the analysis changes', async () => {
    await open();
    getCodeAgeDetails.mockResolvedValue([
      { path: 'lib/other.ts', codeAgeDays: 400, normalizedValue: 1 },
    ]);

    fixture.componentInstance.id.set('analysis-2');
    await settle();

    expect(getCodeAgeDetails).toHaveBeenLastCalledWith('analysis-2');
    expect(listed()).toEqual([
      ['Young', '0'],
      ['Maturing', '0'],
      ['Stable', '1'],
    ]);
    expect(state.colorData()).toEqual([
      { path: 'lib/other.ts', color: CODE_AGE_COLORS.old, intensity: 1 },
    ]);
  });

  it('takes its colors and its sidebar away from the city when it is closed', async () => {
    await open();

    fixture.componentInstance.open.set(false);
    await settle();

    expect(state.colorData()).toEqual([]);
    expect(state.template()).toBeNull();
    expect(sidebar().querySelector('app-code-city-group-list')).toBeNull();
  });

  function category(index: number): HTMLButtonElement {
    return sidebar().querySelectorAll<HTMLButtonElement>('.feature-list__item')[index];
  }

  function coloredPaths(): string[] {
    return state.colorData().map(({ path }) => path);
  }

  it('highlights the files of a hovered category until the pointer leaves it', async () => {
    await open();

    category(0).dispatchEvent(new MouseEvent('mouseenter'));
    await settle();

    expect(coloredPaths()).toEqual(['src/new.ts', 'src/recent.ts']);

    category(0).dispatchEvent(new MouseEvent('mouseleave'));
    await settle();

    expect(coloredPaths()).toHaveLength(4);
  });

  it('keeps highlighting a clicked category, until it is clicked again', async () => {
    await open();

    category(2).click();
    await settle();

    expect(coloredPaths()).toEqual(['src/stable.ts']);

    category(0).dispatchEvent(new MouseEvent('mouseenter'));
    await settle();

    expect(coloredPaths()).toEqual(['src/new.ts', 'src/recent.ts']);

    category(0).dispatchEvent(new MouseEvent('mouseleave'));
    await settle();

    expect(coloredPaths()).toEqual(['src/stable.ts']);

    category(2).click();
    await settle();

    expect(coloredPaths()).toHaveLength(4);
  });

  it('starts with the category given in the address selected and highlighted', async () => {
    await open();

    fixture.componentInstance.category.set('mid');
    await settle();

    expect(category(1).getAttribute('aria-pressed')).toBe('true');
    expect(coloredPaths()).toEqual(['src/maturing.ts']);
  });
});
