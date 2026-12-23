import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import { getTranslocoModule } from '@app/core/transloco';
import { AnalysisResultsFacade } from '../../../../analysis-results.facade';
import type { LeadAuthorsDetails } from '../../../../models/lead-authors.model';
import { CodeCityStateService } from '../../../data-access/code-city-state/code-city-state.service';
import { DEVELOPER_COLORS } from '../../../../utils/developer-colors/developer-colors.utils';
import { LeadAuthorsComponent } from './lead-authors.component';

const FILES: LeadAuthorsDetails[] = [
  { path: 'src/a.ts', leadAuthor: 'Bob' },
  { path: 'src/b.ts', leadAuthor: 'Alice' },
  { path: 'src/c.ts', leadAuthor: 'Bob' },
];

/** Like the Code City shell: it shares its state with the page and shows its sidebar template. */
@Component({
  imports: [LeadAuthorsComponent, NgTemplateOutlet],
  providers: [CodeCityStateService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-lead-authors id="analysis-1" />
    <div class="sidebar"><ng-container [ngTemplateOutlet]="state.template()" /></div>`,
})
class ShellComponent {
  readonly state = inject(CodeCityStateService);
}

/**
 * The page is rendered with its real list, inside a shell that shows its sidebar template. Only
 * the facade is faked.
 */
describe('LeadAuthorsComponent', () => {
  let fixture: ComponentFixture<ShellComponent>;
  let state: CodeCityStateService;
  let getLeadAuthorsDetails: ReturnType<
    typeof vi.fn<(id: string) => Promise<LeadAuthorsDetails[]>>
  >;

  beforeEach(async () => {
    getLeadAuthorsDetails = vi.fn(async () => FILES);
    TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
      providers: [{ provide: AnalysisResultsFacade, useValue: { getLeadAuthorsDetails } }],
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

  function authors(): HTMLButtonElement[] {
    return Array.from(sidebar().querySelectorAll('.feature-list__item'));
  }

  function coloredPaths(): string[] {
    return state.colorData().map(({ path }) => path);
  }

  it('lists the authors with the number of files they lead, those with the most first', () => {
    expect(getLeadAuthorsDetails).toHaveBeenCalledWith('analysis-1');
    expect(text(sidebar().querySelector('h3'))).toBe('Code owners');
    expect(
      authors().map((author) => [
        text(author.querySelector('.feature-list__name')),
        text(author.querySelector('.feature-list__value')),
      ]),
    ).toEqual([
      ['Bob', '2'],
      ['Alice', '1'],
    ]);
  });

  it('lists the authors who lead as many files by name', async () => {
    getLeadAuthorsDetails.mockResolvedValue([
      { path: 'src/a.ts', leadAuthor: 'Zoe' },
      { path: 'src/b.ts', leadAuthor: 'Alice' },
    ]);
    fixture.destroy();
    fixture = TestBed.createComponent(ShellComponent);
    await settle();

    expect(authors().map((author) => text(author.querySelector('.feature-list__name')))).toEqual([
      'Alice',
      'Zoe',
    ]);
  });

  it('puts the files without a lead author together', async () => {
    getLeadAuthorsDetails.mockResolvedValue([
      { path: 'src/a.ts', leadAuthor: null },
      { path: 'src/b.ts', leadAuthor: 'Alice' },
      { path: 'src/c.ts', leadAuthor: null },
    ]);
    fixture.destroy();
    fixture = TestBed.createComponent(ShellComponent);
    state = fixture.componentInstance.state;
    await settle();

    expect(authors().map((author) => text(author.querySelector('.feature-list__name')))).toEqual([
      '-',
      'Alice',
    ]);
    expect(state.colorData()).toEqual([
      { path: 'src/a.ts', color: DEVELOPER_COLORS[0], intensity: 1 },
      { path: 'src/b.ts', color: DEVELOPER_COLORS[1], intensity: 1 },
      { path: 'src/c.ts', color: DEVELOPER_COLORS[0], intensity: 1 },
    ]);
  });

  it('colors every file in the city in the color of its lead author', () => {
    expect(state.colorData()).toEqual([
      { path: 'src/a.ts', color: DEVELOPER_COLORS[0], intensity: 1 },
      { path: 'src/b.ts', color: DEVELOPER_COLORS[1], intensity: 1 },
      { path: 'src/c.ts', color: DEVELOPER_COLORS[0], intensity: 1 },
    ]);
  });

  it('highlights the files of a hovered author until the pointer leaves it', async () => {
    authors()[1].dispatchEvent(new MouseEvent('mouseenter'));
    await settle();

    expect(coloredPaths()).toEqual(['src/b.ts']);

    authors()[1].dispatchEvent(new MouseEvent('mouseleave'));
    await settle();

    expect(coloredPaths()).toHaveLength(3);
  });

  it('keeps highlighting a clicked author, until it is clicked again', async () => {
    authors()[0].click();
    await settle();

    expect(coloredPaths()).toEqual(['src/a.ts', 'src/c.ts']);

    authors()[0].click();
    await settle();

    expect(coloredPaths()).toHaveLength(3);
  });
});
