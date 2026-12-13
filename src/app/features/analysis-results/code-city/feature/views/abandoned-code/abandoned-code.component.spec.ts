import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import { getTranslocoModule } from '@app/core/transloco';
import { AnalysisResultsFacade } from '../../../../analysis-results.facade';
import type { KnowledgeRisksDetails } from '../../../../models/knowledge-risks.model';
import { CodeCityStateService } from '../../../data-access/code-city-state/code-city-state.service';
import { AbandonedCodeComponent } from './abandoned-code.component';

const GRAY = 0x4a4a52;

function file(path: string, normalizedValue: number): KnowledgeRisksDetails {
  return { path, normalizedValue } as KnowledgeRisksDetails;
}

const FILES: KnowledgeRisksDetails[] = [
  file('src/b.ts', 0.25),
  file('src/core/engine.ts', 0.9),
  file('lib\\legacy\\a.ts', 0.25),
  file('src/new.ts', 0),
  file('src/almost-new.ts', 0.004),
];

/** Like the Code City shell: it shares its state with the page and shows its sidebar template. */
@Component({
  imports: [AbandonedCodeComponent, NgTemplateOutlet],
  providers: [CodeCityStateService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-abandoned-code id="analysis-1" />
    <div class="sidebar"><ng-container [ngTemplateOutlet]="state.template()" /></div>`,
})
class ShellComponent {
  readonly state = inject(CodeCityStateService);
}

/**
 * The page is rendered with its real list, inside a shell that shows its sidebar template. Only
 * the facade is faked.
 */
describe('AbandonedCodeComponent', () => {
  let fixture: ComponentFixture<ShellComponent>;
  let state: CodeCityStateService;
  let getKnowledgeRisksDetails: ReturnType<
    typeof vi.fn<(id: string) => Promise<KnowledgeRisksDetails[]>>
  >;

  async function open(files: KnowledgeRisksDetails[]): Promise<void> {
    getKnowledgeRisksDetails = vi.fn(async () => files);
    TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
      providers: [{ provide: AnalysisResultsFacade, useValue: { getKnowledgeRisksDetails } }],
    });

    fixture = TestBed.createComponent(ShellComponent);
    state = fixture.componentInstance.state;
    await fixture.whenStable();
    fixture.detectChanges();
  }

  afterEach(() => {
    fixture.destroy();
  });

  function sidebar(): HTMLElement {
    return fixture.nativeElement.querySelector('.sidebar');
  }

  function text(element: Element | null): string | null {
    return element?.textContent?.replace(/\s+/g, ' ').trim() ?? null;
  }

  /** The files listed in the sidebar, with their values. */
  function listed(): string[][] {
    return Array.from(sidebar().querySelectorAll('.feature-list__item')).map((item) => [
      text(item.querySelector('.feature-list__name'))!,
      text(item.querySelector('.feature-list__value'))!,
    ]);
  }

  it('shows the list of the shared kind, under its title', async () => {
    await open(FILES);

    expect(getKnowledgeRisksDetails).toHaveBeenCalledWith('analysis-1');
    expect(text(sidebar().querySelector('app-code-city-list h3'))).toBe('Abandoned code');
  });

  it('lists the files by name, the most abandoned first, leaving out those at 0%', async () => {
    await open(FILES);

    expect(listed()).toEqual([
      ['engine.ts', '90%'],
      ['a.ts', '25%'],
      ['b.ts', '25%'],
    ]);
  });

  it('lists at most 50 files', async () => {
    await open(Array.from({ length: 60 }, (_, i) => file(`f${i}.ts`, 0.5)));

    expect(listed()).toHaveLength(50);
  });

  it('says that there is no data when no file has abandoned code', async () => {
    await open([file('src/new.ts', 0)]);

    expect(text(sidebar().querySelector('.feature-list__empty'))).toBe('No data to display');
  });

  it('selects a clicked file', async () => {
    await open(FILES);

    sidebar().querySelector<HTMLButtonElement>('.feature-list__item')!.click();

    expect(state.selectedNodePath()).toBe('src/core/engine.ts');
  });

  it('colors the files with abandoned code in the city, the more abandoned the darker', async () => {
    await open(FILES);

    expect(state.colorData()).toEqual([
      { path: 'src/core/engine.ts', color: GRAY, intensity: 0.9 },
      { path: 'lib\\legacy\\a.ts', color: GRAY, intensity: 0.25 },
      { path: 'src/b.ts', color: GRAY, intensity: 0.25 },
    ]);
  });
});
