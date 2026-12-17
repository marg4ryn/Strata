import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { InteractivityChecker } from '@angular/cdk/a11y';
import { OverlayContainer } from '@angular/cdk/overlay';
import { MockService } from 'ng-mocks';

import { ContextLogger, LoggerService } from '@app/core/logger';
import { getTranslocoModule } from '@app/core/transloco';
import { AnalysisResultsFacade } from '@app/features/analysis-results';
import { AnalysisHistoryFacade } from '../../analysis-history.facade';
import type { AnalysisHistoryEntry } from '../../analysis-history.model';
import { AnalysisHistoryPanelComponent } from './analysis-history-panel.component';

function entry(repo: string): AnalysisHistoryEntry {
  return {
    analysisId: `${repo}-id`,
    completedAt: new Date(2026, 0, 15, 12, 0).getTime(),
    target: { targetURL: `https://github.com/owner/${repo}.git`, limitRange: false, range: null },
  };
}

describe('AnalysisHistoryPanelComponent', () => {
  let fixture: ComponentFixture<AnalysisHistoryPanelComponent> | undefined;
  let facade: AnalysisHistoryFacade;
  let results: { navigateToAnalysis: ReturnType<typeof vi.fn> };
  let overlay: HTMLElement;

  beforeEach(() => {
    results = { navigateToAnalysis: vi.fn() };

    TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
      providers: [
        { provide: AnalysisResultsFacade, useValue: results },
        {
          provide: LoggerService,
          useValue: MockService(LoggerService, { withContext: () => MockService(ContextLogger) }),
        },
        // jsdom has no layout, so CDK would consider every element non-focusable.
        // tabIndex is computed correctly by jsdom (0 for buttons, -1 for plain elements).
        {
          provide: InteractivityChecker,
          useValue: {
            isFocusable: (element: HTMLElement) => element.tabIndex >= 0,
            isTabbable: (element: HTMLElement) => element.tabIndex >= 0,
          },
        },
      ],
    });

    facade = TestBed.inject(AnalysisHistoryFacade);
    facade.openPanel();
    overlay = TestBed.inject(OverlayContainer).getContainerElement();
    fixture = undefined;
  });

  afterEach(() => {
    localStorage.clear();
  });

  /** Creates the panel on first call, then re-renders it. */
  async function render(): Promise<void> {
    fixture ??= TestBed.createComponent(AnalysisHistoryPanelComponent);
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function panel(): HTMLElement {
    return fixture!.nativeElement;
  }

  function closeButton(): HTMLButtonElement {
    return panel().querySelector('.history-panel__close')!;
  }

  function repos(): string[] {
    return Array.from(panel().querySelectorAll('.history-item__url')).map((url) =>
      url.textContent!.trim(),
    );
  }

  function entryButton(repo: string, kind: 'load' | 'delete'): HTMLButtonElement {
    const item = Array.from(panel().querySelectorAll('app-analysis-history-item')).find((el) =>
      el.textContent?.includes(`owner/${repo}`),
    )!;
    return item.querySelector(`.history-item__${kind}`)!;
  }

  async function confirm(): Promise<void> {
    const buttons = Array.from(
      overlay.querySelectorAll<HTMLButtonElement>('[role="dialog"] button'),
    );
    buttons.find((button) => button.textContent?.trim() === 'Confirm')!.click();
    // The item emits only after the confirmation promise resolves, so settle before rendering.
    await fixture!.whenStable();
    await render();
  }

  it('shows a translated title', async () => {
    await render();

    expect(panel().querySelector('.history-panel__title')!.textContent).toBe('Analysis history');
  });

  it('moves focus to its first control when it opens', async () => {
    await render();

    expect(document.activeElement).toBe(closeButton());
  });

  it('offers a translated close button that closes the panel', async () => {
    await render();

    expect(closeButton().getAttribute('aria-label')).toBe('Close analysis history');

    closeButton().click();

    expect(facade.showPanel()).toBe(false);
  });

  it('says the history is empty', async () => {
    await render();

    expect(panel().querySelector('.history-panel__empty')!.textContent!.trim()).toBe(
      'Analysis history is empty.',
    );
    expect(repos()).toEqual([]);
  });

  describe('with entries', () => {
    beforeEach(async () => {
      facade.addAnalysisHistoryEntry(entry('alpha'));
      facade.addAnalysisHistoryEntry(entry('beta'));
      await render();
    });

    it('lists the analysed repositories', () => {
      expect(repos()).toEqual(['owner/alpha', 'owner/beta']);
      expect(panel().querySelector('.history-panel__empty')).toBeNull();
    });

    it('closes the panel and opens a confirmed analysis', async () => {
      entryButton('beta', 'load').click();
      await render();
      await confirm();

      expect(facade.showPanel()).toBe(false);
      expect(results.navigateToAnalysis).toHaveBeenCalledExactlyOnceWith('beta-id');
    });

    it('removes a confirmed entry', async () => {
      entryButton('alpha', 'delete').click();
      await render();
      await confirm();

      expect(repos()).toEqual(['owner/beta']);
      expect(facade.showPanel()).toBe(true);
      expect(results.navigateToAnalysis).not.toHaveBeenCalled();
    });

    it('shows the empty state after removing the last entry', async () => {
      for (const repo of ['alpha', 'beta']) {
        entryButton(repo, 'delete').click();
        await render();
        await confirm();
      }

      expect(panel().querySelector('.history-panel__empty')).not.toBeNull();
    });
  });
});
