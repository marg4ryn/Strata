import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { getTranslocoModule } from '@app/core/transloco';
import { AnalysisResultsFacade } from '../../../../analysis-results.facade';
import type { FileExtension } from '../../../../models/file-extensions.model';
import { CodeCityStateService } from '../../../data-access/code-city-state/code-city-state.service';
import { FileTypesComponent } from './file-types.component';

const FILES: FileExtension[] = [
  { path: 'src/a.ts', type: 'TypeScript' },
  { path: 'src/a.css', type: 'CSS' },
  { path: 'src/b.ts', type: 'TypeScript' },
  { path: 'src/b.scss', type: 'SCSS' },
  { path: 'data.bin', type: 'Binary' },
];

/** Like the Code City shell: it shares its state with the page and shows its sidebar template. */
@Component({
  imports: [FileTypesComponent, NgTemplateOutlet],
  providers: [CodeCityStateService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-file-types id="analysis-1" [type]="type()" />
    <div class="sidebar"><ng-container [ngTemplateOutlet]="state.template()" /></div>`,
})
class ShellComponent {
  readonly state = inject(CodeCityStateService);
  readonly type = signal<string | undefined>(undefined);
}

/**
 * The page is rendered with its real list, inside a shell that shows its sidebar template. Only
 * the facade is faked.
 */
describe('FileTypesComponent', () => {
  let fixture: ComponentFixture<ShellComponent>;
  let state: CodeCityStateService;
  let getFileExtensions: ReturnType<typeof vi.fn<(id: string) => Promise<FileExtension[]>>>;

  beforeEach(async () => {
    getFileExtensions = vi.fn(async () => FILES);
    TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
      providers: [
        provideRouter([]),
        { provide: AnalysisResultsFacade, useValue: { getFileExtensions } },
      ],
    });

    fixture = TestBed.createComponent(ShellComponent);
    state = fixture.componentInstance.state;
    await settle();
  });

  afterEach(() => {
    fixture.destroy();
  });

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

  function types(): HTMLButtonElement[] {
    return Array.from(sidebar().querySelectorAll('.feature-list__item'));
  }

  function coloredPaths(): string[] {
    return state.colorData().map(({ path }) => path);
  }

  it('lists the types under the title, with their file counts, the most common first', () => {
    expect(getFileExtensions).toHaveBeenCalledWith('analysis-1');
    expect(text(sidebar().querySelector('h3'))).toBe('File types');
    expect(
      types().map((type) => [
        text(type.querySelector('.feature-list__name')),
        text(type.querySelector('.feature-list__value')),
      ]),
    ).toEqual([
      ['TypeScript', '2'],
      ['Binary', '1'],
      ['CSS', '1'],
      ['SCSS', '1'],
    ]);
  });

  it('colors every file in the city by its type, in the color of its type in the list', () => {
    expect(state.colorData()).toEqual([
      { path: 'src/a.ts', color: 0x3178c6, intensity: 1 },
      { path: 'src/a.css', color: 0x1572b6, intensity: 1 },
      { path: 'src/b.ts', color: 0x3178c6, intensity: 1 },
      { path: 'src/b.scss', color: 0xcc6699, intensity: 1 },
      { path: 'data.bin', color: 0x808080, intensity: 1 },
    ]);
    expect(
      types()[0]
        .querySelector<HTMLElement>('.feature-list__color')!
        .style.getPropertyValue('--color'),
    ).toBe('#3178c6');
  });

  it('puts the files whose type is not known together, in gray', async () => {
    getFileExtensions.mockResolvedValue([
      { path: 'a.ts', type: 'TypeScript' },
      { path: 'b', type: null },
      { path: 'c', type: null },
    ]);
    fixture.destroy();
    fixture = TestBed.createComponent(ShellComponent);
    state = fixture.componentInstance.state;
    await settle();

    expect(
      types().map((type) => [
        text(type.querySelector('.feature-list__name')),
        text(type.querySelector('.feature-list__value')),
      ]),
    ).toEqual([
      ['Unknown type', '2'],
      ['TypeScript', '1'],
    ]);
    expect(state.colorData()).toEqual([
      { path: 'a.ts', color: 0x3178c6, intensity: 1 },
      { path: 'b', color: 0x808080, intensity: 1 },
      { path: 'c', color: 0x808080, intensity: 1 },
    ]);
  });

  it('highlights the files of a hovered type until the pointer leaves it', async () => {
    types()[0].dispatchEvent(new MouseEvent('mouseenter'));
    await settle();

    expect(coloredPaths()).toEqual(['src/a.ts', 'src/b.ts']);

    types()[0].dispatchEvent(new MouseEvent('mouseleave'));
    await settle();

    expect(coloredPaths()).toHaveLength(5);
  });

  it('keeps highlighting a clicked type, until it is clicked again', async () => {
    types()[2].click();
    await settle();

    expect(coloredPaths()).toEqual(['src/a.css']);

    types()[2].click();
    await settle();

    expect(coloredPaths()).toHaveLength(5);
  });

  it('starts with the type given in the address selected, highlighted and scrolled to', async () => {
    const scrolled: Element[] = [];
    vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (this: Element) {
      scrolled.push(this);
    });

    fixture.componentInstance.type.set('CSS');
    await settle();

    const css = types().find((type) => type.dataset['key'] === 'CSS')!;
    expect(css.getAttribute('aria-pressed')).toBe('true');
    expect(coloredPaths()).toEqual(['src/a.css']);
    expect(scrolled).toContain(css);
    vi.restoreAllMocks();
  });

  it('lets the type from the address be clicked off like any other', async () => {
    fixture.componentInstance.type.set('CSS');
    await settle();

    types()
      .find((type) => type.dataset['key'] === 'CSS')!
      .click();
    await settle();

    expect(coloredPaths()).toHaveLength(5);
  });
});
