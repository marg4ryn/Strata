import { TestBed } from '@angular/core/testing';
import { MockService } from 'ng-mocks';

import { ContextLogger, LoggerService } from '@app/core/logger';
import { AnalysisResultsFacade } from '@app/features/analysis-results';
import { AnalysisHistoryFacade } from './analysis-history.facade';
import type { AnalysisHistoryEntry } from './analysis-history.model';

const CHANNEL = 'analysis-history-sync';
const STORAGE_KEY = 'analysisHistory';

function entry(analysisId: string): AnalysisHistoryEntry {
  return {
    analysisId,
    completedAt: new Date(2026, 0, 15, 12, 0).getTime(),
    target: {
      targetURL: `https://github.com/owner/${analysisId}.git`,
      limitRange: false,
      range: null,
    },
  };
}

/**
 * The analysis history module is tested through its public API only. The service, store and
 * storage inside are real; the boundaries are localStorage (jsdom), BroadcastChannel (another
 * browser tab is simulated by a second channel with the same name), navigation to the results
 * and the console.
 */
describe('AnalysisHistoryFacade', () => {
  let otherTab: BroadcastChannel;
  let fromThisTab: unknown[];
  let results: { navigateToAnalysis: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    otherTab = new BroadcastChannel(CHANNEL);
    fromThisTab = [];
    otherTab.onmessage = (event) => fromThisTab.push(event.data);
    configure();
  });

  afterEach(() => {
    otherTab.close();
    localStorage.clear();
  });

  function configure(): void {
    results = { navigateToAnalysis: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        { provide: AnalysisResultsFacade, useValue: results },
        {
          provide: LoggerService,
          useValue: MockService(LoggerService, { withContext: () => MockService(ContextLogger) }),
        },
      ],
    });
  }

  function facade(): AnalysisHistoryFacade {
    return TestBed.inject(AnalysisHistoryFacade);
  }

  /** Simulates a page reload: new injector, same localStorage. */
  function reloadApp(): void {
    TestBed.resetTestingModule();
    configure();
    facade().loadAnalysisHistory();
  }

  function ids(): string[] {
    return (
      facade()
        .analysisHistory()
        ?.map((e) => e.analysisId) ?? []
    );
  }

  /** BroadcastChannel delivers messages asynchronously. */
  function deliveries(): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, 20));
  }

  it('starts with no history and a closed panel', () => {
    expect(facade().analysisHistory()).toBeNull();
    expect(facade().showPanel()).toBe(false);
  });

  it('opens and closes the panel', () => {
    facade().openPanel();
    expect(facade().showPanel()).toBe(true);

    facade().closePanel();
    expect(facade().showPanel()).toBe(false);
  });

  it('navigates to a chosen analysis', () => {
    facade().loadAnalysis('a1');

    expect(results.navigateToAnalysis).toHaveBeenCalledExactlyOnceWith('a1');
  });

  describe('in this tab', () => {
    it('adds entries in the order they were completed', () => {
      facade().addAnalysisHistoryEntry(entry('a1'));
      facade().addAnalysisHistoryEntry(entry('a2'));

      expect(facade().analysisHistory()).toEqual([entry('a1'), entry('a2')]);
    });

    it('removes only the chosen entry', () => {
      facade().addAnalysisHistoryEntry(entry('a1'));
      facade().addAnalysisHistoryEntry(entry('a2'));

      facade().removeAnalysisHistoryEntry('a1');

      expect(ids()).toEqual(['a2']);
    });

    it('leaves no history after removing the last entry', () => {
      facade().addAnalysisHistoryEntry(entry('a1'));

      facade().removeAnalysisHistoryEntry('a1');

      expect(facade().analysisHistory()).toBeNull();
    });

    it.each([
      ['an unknown entry', () => facade().addAnalysisHistoryEntry(entry('a1')), ['a1']],
      ['from an empty history', () => undefined, []],
    ])('ignores removing %s', (_, arrange, expected) => {
      arrange();

      facade().removeAnalysisHistoryEntry('unknown');

      expect(ids()).toEqual(expected);
    });
  });

  describe('after a page reload', () => {
    it('restores the history', () => {
      facade().addAnalysisHistoryEntry(entry('a1'));
      facade().addAnalysisHistoryEntry(entry('a2'));

      reloadApp();

      expect(facade().analysisHistory()).toEqual([entry('a1'), entry('a2')]);
    });

    it('remembers removed entries', () => {
      facade().addAnalysisHistoryEntry(entry('a1'));
      facade().addAnalysisHistoryEntry(entry('a2'));
      facade().removeAnalysisHistoryEntry('a1');

      reloadApp();

      expect(ids()).toEqual(['a2']);
    });

    it('remembers removing the last entry', () => {
      facade().addAnalysisHistoryEntry(entry('a1'));
      facade().removeAnalysisHistoryEntry('a1');

      reloadApp();

      expect(facade().analysisHistory()).toBeNull();
      expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    });

    it('starts empty when the stored data is corrupted', () => {
      localStorage.setItem(STORAGE_KEY, '{not json');

      reloadApp();

      expect(facade().analysisHistory()).toBeNull();
    });
  });

  describe('synchronization with other tabs', () => {
    it('tells other tabs about an added entry', async () => {
      facade().addAnalysisHistoryEntry(entry('a1'));
      await deliveries();

      expect(fromThisTab).toEqual([{ type: 'add', analysisHistoryEntry: entry('a1') }]);
    });

    it('tells other tabs about a removed entry', async () => {
      facade().addAnalysisHistoryEntry(entry('a1'));
      facade().removeAnalysisHistoryEntry('a1');
      await deliveries();

      expect(fromThisTab).toContainEqual({ type: 'remove', analysisId: 'a1' });
    });

    it('shows an entry added in another tab without writing it to storage again', async () => {
      facade().loadAnalysisHistory();

      otherTab.postMessage({ type: 'add', analysisHistoryEntry: entry('a1') });
      await deliveries();

      expect(facade().analysisHistory()).toEqual([entry('a1')]);
      expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    });

    it('hides an entry removed in another tab', async () => {
      facade().addAnalysisHistoryEntry(entry('a1'));
      facade().addAnalysisHistoryEntry(entry('a2'));

      otherTab.postMessage({ type: 'remove', analysisId: 'a1' });
      await deliveries();

      expect(ids()).toEqual(['a2']);
    });

    it('ignores unknown messages', async () => {
      facade().addAnalysisHistoryEntry(entry('a1'));

      otherTab.postMessage({ type: 'unknown', analysisId: 'a1' });
      await deliveries();

      expect(ids()).toEqual(['a1']);
    });

    it('stops listening once the app is destroyed', async () => {
      const destroyed = facade();
      facade().loadAnalysisHistory();
      TestBed.resetTestingModule();

      otherTab.postMessage({ type: 'add', analysisHistoryEntry: entry('a1') });
      await deliveries();

      expect(destroyed.analysisHistory()).toBeNull();
    });
  });
});
