import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import { getTranslocoModule } from '@app/core/transloco';
import { AnalysisResultsFacade } from '../../../../analysis-results.facade';
import type { ChangeCoupling } from '../../../../models/change-coupling.model';
import { CodeCityStateService } from '../../../data-access/code-city-state/code-city-state.service';
import { ChangeCouplingComponent } from './change-coupling.component';

const COUPLING: ChangeCoupling[] = [
  {
    path: 'src/b.ts',
    coupledFiles: [{ path: 'src/a.ts', sharedCommits: 4, percentage: 40 }],
  },
  {
    path: 'src/a.ts',
    coupledFiles: [
      { path: 'src/b.ts', sharedCommits: 4, percentage: 80 },
      { path: 'lib/c.ts', sharedCommits: 1, percentage: 12.5 },
    ],
  },
];

/** Like the Code City shell: it shares its state with the page and shows its sidebar template. */
@Component({
  imports: [ChangeCouplingComponent, NgTemplateOutlet],
  providers: [CodeCityStateService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-change-coupling id="analysis-1" />
    <div class="sidebar"><ng-container [ngTemplateOutlet]="state.template()" /></div>`,
})
class ShellComponent {
  readonly state = inject(CodeCityStateService);
}

/**
 * The page is rendered with its real lists, inside a shell that shows its sidebar template. Only
 * the facade is faked.
 */
describe('ChangeCouplingComponent', () => {
  let fixture: ComponentFixture<ShellComponent>;
  let state: CodeCityStateService;
  let getChangeCoupling: ReturnType<typeof vi.fn<(id: string) => Promise<ChangeCoupling[]>>>;

  beforeEach(async () => {
    getChangeCoupling = vi.fn(async () => COUPLING);

    TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
      providers: [{ provide: AnalysisResultsFacade, useValue: { getChangeCoupling } }],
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

  function text(element: Element | null): string | null {
    return element?.textContent?.replace(/\s+/g, ' ').trim() ?? null;
  }

  function lists(): HTMLElement[] {
    return Array.from(fixture.nativeElement.querySelectorAll('.sidebar app-code-city-list'));
  }

  /** The files listed in one of the two lists, with their values. */
  function listed(list: HTMLElement): string[][] {
    return Array.from(list.querySelectorAll('.feature-list__item')).map((item) => [
      text(item.querySelector('.feature-list__name'))!,
      text(item.querySelector('.feature-list__value'))!,
    ]);
  }

  function empty(list: HTMLElement): string | null {
    return text(list.querySelector('.feature-list__empty'));
  }

  it('shows two lists of the shared kind, under their titles', () => {
    expect(getChangeCoupling).toHaveBeenCalledWith('analysis-1');
    expect(lists().map((list) => text(list.querySelector('h3')))).toEqual([
      'Files with coupling',
      'Coupled files',
    ]);
  });

  it('lists the files by name, those with the most coupled files first', () => {
    expect(listed(lists()[0])).toEqual([
      ['a.ts', '2'],
      ['b.ts', '1'],
    ]);
  });

  /** Opens the page again, with the data the facade gives now. */
  function reopen(): void {
    fixture.destroy();
    fixture = TestBed.createComponent(ShellComponent);
    state = fixture.componentInstance.state;
  }

  it('lists the files with as many coupled files by their path', async () => {
    getChangeCoupling.mockResolvedValue([
      { path: 'src/z.ts', coupledFiles: [{ path: 'src/a.ts', sharedCommits: 1, percentage: 10 }] },
      { path: 'lib/y.ts', coupledFiles: [{ path: 'src/a.ts', sharedCommits: 1, percentage: 10 }] },
    ]);
    reopen();
    await settle();

    expect(listed(lists()[0])).toEqual([
      ['y.ts', '1'],
      ['z.ts', '1'],
    ]);
  });

  it('shows the coupled files of a file selected before the data loaded', async () => {
    let resolve!: (coupling: ChangeCoupling[]) => void;
    getChangeCoupling.mockReturnValue(new Promise((r) => (resolve = r)));
    reopen();
    state.selectedNodePath.set('src/a.ts');
    fixture.detectChanges();

    expect(listed(lists()[1])).toEqual([]);

    resolve(COUPLING);
    await settle();

    expect(listed(lists()[1])).toEqual([
      ['b.ts', '80%'],
      ['c.ts', '13%'],
    ]);
  });

  it('asks to pick a file before showing its coupled files', () => {
    expect(listed(lists()[1])).toEqual([]);
    expect(empty(lists()[1])).toBe(
      'Select a file from the first list to see the files coupled with it.',
    );
  });

  it('shows the files coupled with the selected one, with the share of its commits', async () => {
    lists()[0].querySelector<HTMLButtonElement>('.feature-list__item')!.click();
    await settle();

    expect(state.selectedNodePath()).toBe('src/a.ts');
    expect(listed(lists()[1])).toEqual([
      ['b.ts', '80%'],
      ['c.ts', '13%'],
    ]);
  });

  it('says when the selected file has no coupled files, as it is not in the data', async () => {
    state.selectedNodePath.set('src/lonely.ts');
    await settle();

    expect(empty(lists()[1])).toBe('No coupled files');
  });

  it('colors the coupled files in the city, or all files with coupling when none is selected', async () => {
    expect(state.colorData().map(({ path }) => path)).toEqual(['src/b.ts', 'src/a.ts']);

    state.selectedNodePath.set('src/a.ts');
    await settle();

    expect(state.colorData().map(({ path }) => path)).toEqual(['src/b.ts', 'lib/c.ts']);
  });

  it('colors the files coupled with a hovered file until the pointer leaves it', async () => {
    state.hoveredNodePath.set('src/b.ts');
    await settle();

    expect(state.colorData().map(({ path }) => path)).toEqual(['src/a.ts']);
    expect(listed(lists()[1])).toEqual([]);

    state.hoveredNodePath.set(null);
    await settle();

    expect(state.colorData().map(({ path }) => path)).toEqual(['src/b.ts', 'src/a.ts']);
  });

  it('goes back to the coupled files of the selected file when the pointer leaves', async () => {
    state.selectedNodePath.set('src/a.ts');
    state.hoveredNodePath.set('src/b.ts');
    await settle();

    expect(state.colorData().map(({ path }) => path)).toEqual(['src/a.ts']);
    expect(listed(lists()[1]).map(([name]) => name)).toEqual(['b.ts', 'c.ts']);

    state.hoveredNodePath.set(null);
    await settle();

    expect(state.colorData().map(({ path }) => path)).toEqual(['src/b.ts', 'lib/c.ts']);
  });

  it('keeps the colors when hovering something without coupled files, such as a folder', async () => {
    state.selectedNodePath.set('src/a.ts');
    state.hoveredNodePath.set('src');
    await settle();

    expect(state.colorData().map(({ path }) => path)).toEqual(['src/b.ts', 'lib/c.ts']);
  });
});
