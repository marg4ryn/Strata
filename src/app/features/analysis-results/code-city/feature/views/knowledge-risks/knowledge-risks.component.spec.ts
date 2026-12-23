import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { getTranslocoModule } from '@app/core/transloco';
import { AnalysisResultsFacade } from '../../../../analysis-results.facade';
import type { KnowledgeRisksDetails } from '../../../../models/knowledge-risks.model';
import { CodeCityStateService } from '../../../data-access/code-city-state/code-city-state.service';
import { knowledgeRiskColor } from '../../../utils/knowledge-risk/knowledge-risk.utils';
import { KnowledgeRisksComponent } from './knowledge-risks.component';

function file(path: string, knowledgeRisk: KnowledgeRisksDetails['knowledgeRisk']) {
  return { path, knowledgeRisk } as KnowledgeRisksDetails;
}

const FILES: KnowledgeRisksDetails[] = [
  file('src/a.ts', 'SINGLE_OWNER'),
  file('src/b.ts', 'DIFFUSED'),
  file('src/c.ts', 'SINGLE_OWNER'),
];

/** Like the Code City shell: it shares its state with the page and shows its sidebar template. */
@Component({
  imports: [KnowledgeRisksComponent, NgTemplateOutlet],
  providers: [CodeCityStateService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-knowledge-risks id="analysis-1" [risk]="risk()" />
    <div class="sidebar"><ng-container [ngTemplateOutlet]="state.template()" /></div>`,
})
class ShellComponent {
  readonly state = inject(CodeCityStateService);
  readonly risk = signal<string | undefined>(undefined);
}

/**
 * The page is rendered with its real list, inside a shell that shows its sidebar template. Only
 * the facade is faked.
 */
describe('KnowledgeRisksComponent', () => {
  let fixture: ComponentFixture<ShellComponent>;
  let state: CodeCityStateService;
  let getKnowledgeRisksDetails: ReturnType<
    typeof vi.fn<(id: string) => Promise<KnowledgeRisksDetails[]>>
  >;

  beforeEach(async () => {
    getKnowledgeRisksDetails = vi.fn(async () => FILES);
    TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
      providers: [
        provideRouter([]),
        { provide: AnalysisResultsFacade, useValue: { getKnowledgeRisksDetails } },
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

  function risks(): HTMLButtonElement[] {
    return Array.from(sidebar().querySelectorAll('.feature-list__item'));
  }

  function coloredPaths(): string[] {
    return state.colorData().map(({ path }) => path);
  }

  it('lists every risk by its name, with the number of files, the most common first', () => {
    expect(getKnowledgeRisksDetails).toHaveBeenCalledWith('analysis-1');
    expect(text(sidebar().querySelector('h3'))).toBe('Ownership risks');
    expect(
      risks().map((risk) => [
        text(risk.querySelector('.feature-list__name')),
        text(risk.querySelector('.feature-list__value')),
      ]),
    ).toEqual([
      ['Single owner', '2'],
      ['No clear owner', '1'],
      ['Abandoned', '0'],
      ['Balanced', '0'],
    ]);
  });

  it('lists the unknown risk, once, only when some file has a risk the app does not know', async () => {
    fixture.destroy();
    getKnowledgeRisksDetails.mockResolvedValue([
      ...FILES,
      file('src/d.ts', 'UNKNOWN'),
      file('src/e.ts', 'NEW_RISK' as KnowledgeRisksDetails['knowledgeRisk']),
      file('src/f.ts', null as unknown as KnowledgeRisksDetails['knowledgeRisk']),
    ]);
    fixture = TestBed.createComponent(ShellComponent);
    state = fixture.componentInstance.state;
    await settle();

    const unknown = risks().filter(
      (risk) => text(risk.querySelector('.feature-list__name')) === 'Unknown',
    );
    expect(unknown).toHaveLength(1);
    expect(text(unknown[0].querySelector('.feature-list__value'))).toBe('3');

    unknown[0].dispatchEvent(new MouseEvent('mouseenter'));
    await settle();

    expect(coloredPaths()).toEqual(['src/d.ts', 'src/e.ts', 'src/f.ts']);
  });

  it('colors every file in the city by its risk', () => {
    expect(state.colorData()).toEqual([
      { path: 'src/a.ts', color: knowledgeRiskColor('SINGLE_OWNER'), intensity: 1 },
      { path: 'src/b.ts', color: knowledgeRiskColor('DIFFUSED'), intensity: 1 },
      { path: 'src/c.ts', color: knowledgeRiskColor('SINGLE_OWNER'), intensity: 1 },
    ]);
  });

  it('highlights the files of a hovered risk until the pointer leaves it', async () => {
    risks()[0].dispatchEvent(new MouseEvent('mouseenter'));
    await settle();

    expect(coloredPaths()).toEqual(['src/a.ts', 'src/c.ts']);

    risks()[0].dispatchEvent(new MouseEvent('mouseleave'));
    await settle();

    expect(coloredPaths()).toHaveLength(3);
  });

  it('keeps highlighting a clicked risk, and highlights nothing for a risk of no file', async () => {
    risks()[1].click();
    await settle();

    expect(coloredPaths()).toEqual(['src/b.ts']);

    risks()[2].click();
    await settle();

    expect(coloredPaths()).toEqual([]);
  });

  it('starts with the risk given in the address selected and highlighted', async () => {
    fixture.componentInstance.risk.set('DIFFUSED');
    await settle();

    const diffused = risks().find((risk) => risk.dataset['key'] === 'DIFFUSED')!;
    expect(diffused.getAttribute('aria-pressed')).toBe('true');
    expect(coloredPaths()).toEqual(['src/b.ts']);
  });
});
