import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { MockService } from 'ng-mocks';

import { ContextLogger, LoggerService } from '@app/core/logger';
import { AnalysisHistoryFacade } from '@app/features/analysis-history';
import { AnalysisResultsFacade } from '@app/features/analysis-results';
import { NotificationsFacade } from '@app/features/notifications';
import { AnalysisRunFacade } from './analysis-run.facade';
import type { AnalysisTargetFormModel, PendingAnalysis } from './analysis-run.model';
import {
  FakeLockManager,
  FakeWebSocket,
} from './data-access/analysis-run-testing/analysis-run-testing.utils';

const URL = 'https://github.com/owner/repo.git';
const NOW = new Date(2026, 0, 15, 12, 0).getTime();

const WHOLE_HISTORY: AnalysisTargetFormModel = {
  targetURL: URL,
  limitRange: false,
  startDate: null,
  endDate: null,
};

/** The form produces dates at UTC midnight. */
const LIMITED_RANGE: AnalysisTargetFormModel = {
  targetURL: URL,
  limitRange: true,
  startDate: new Date('2024-01-01T00:00:00Z'),
  endDate: new Date('2024-06-30T00:00:00Z'),
};

function pending(sessionId: string, targetURL = URL): PendingAnalysis {
  return {
    sessionId,
    startedAt: NOW - 60_000,
    target: { targetURL, limitRange: false, range: null },
  };
}

/**
 * The analysis run is tested through its public API only. The services, the store and both
 * storages are real. The boundaries are faked: the analysis server (WebSocket), other browser
 * tabs (Web Locks), the clock, the other features' facades and the console.
 */
describe('AnalysisRunFacade', () => {
  let locks: FakeLockManager;
  let notifications: Record<
    | 'sendNotificationSuccess'
    | 'sendNotificationInfo'
    | 'sendNotificationWarning'
    | 'sendNotificationError',
    ReturnType<typeof vi.fn>
  >;
  let history: { addAnalysisHistoryEntry: ReturnType<typeof vi.fn> };
  let results: { navigateToAnalysis: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    vi.setSystemTime(NOW);

    FakeWebSocket.instances = [];
    vi.stubGlobal('WebSocket', FakeWebSocket);
    locks = new FakeLockManager();
    vi.stubGlobal('navigator', { ...navigator, locks });

    configure();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    localStorage.clear();
    sessionStorage.clear();
  });

  function configure(): void {
    notifications = {
      sendNotificationSuccess: vi.fn(),
      sendNotificationInfo: vi.fn(),
      sendNotificationWarning: vi.fn(),
      sendNotificationError: vi.fn(),
    };
    history = { addAnalysisHistoryEntry: vi.fn() };
    results = { navigateToAnalysis: vi.fn() };

    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'elsewhere', children: [] }]),
        { provide: NotificationsFacade, useValue: notifications },
        { provide: AnalysisHistoryFacade, useValue: history },
        { provide: AnalysisResultsFacade, useValue: results },
        {
          provide: LoggerService,
          useValue: MockService(LoggerService, { withContext: () => MockService(ContextLogger) }),
        },
      ],
    });
  }

  function facade(): AnalysisRunFacade {
    return TestBed.inject(AnalysisRunFacade);
  }

  /** Simulates a page reload in this tab: new injector, same storages, this tab's locks released. */
  function reloadTab(): void {
    locks.releaseThisTab();
    TestBed.resetTestingModule();
    FakeWebSocket.instances = [];
    configure();
  }

  /** Lets lock requests and effects settle. */
  async function settle(): Promise<void> {
    await vi.advanceTimersByTimeAsync(0);
    TestBed.tick();
  }

  function server(): FakeWebSocket {
    return FakeWebSocket.latest();
  }

  function storedPendingAnalyses(): PendingAnalysis[] {
    return JSON.parse(localStorage.getItem('pendingAnalyses') ?? '[]');
  }

  function storedSessionId(): string | null {
    return JSON.parse(sessionStorage.getItem('sessionId') ?? 'null');
  }

  function savePendingAnalyses(...analyses: PendingAnalysis[]): void {
    localStorage.setItem('pendingAnalyses', JSON.stringify(analyses));
  }

  async function start(form = WHOLE_HISTORY): Promise<string> {
    facade().startNewAnalysis(form);
    await settle();
    server().accept();
    return facade().pendingAnalysis()!.sessionId;
  }

  it('starts idle', () => {
    expect(facade().isBusy()).toBe(false);
    expect(facade().pendingAnalysis()).toBeNull();
    expect(facade().showModal()).toBe(false);
  });

  it('navigates to the start page', async () => {
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/elsewhere');
    expect(router.url).toBe('/elsewhere');

    facade().navigateToStartNewAnalysis();
    await settle();

    expect(TestBed.inject(Router).url).toBe('/');
  });

  describe('starting an analysis', () => {
    it('connects to the analysis server with the repository URL', async () => {
      const sessionId = await start();

      expect(server().url).toMatch(/^ws:\/\/.+\/analysis\?/);
      expect(server().params).toEqual({ sessionId, repositoryUrl: URL });
      expect(facade().isBusy()).toBe(true);
    });

    it('sends the limited date range with the local time zone', async () => {
      await start(LIMITED_RANGE);

      expect(server().params).toMatchObject({
        startDate: '2024-01-01',
        endDate: '2024-06-30',
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      });
    });

    it('remembers the analysis, so it survives closing the tab', async () => {
      const sessionId = await start();

      expect(facade().pendingAnalysis()).toEqual({
        sessionId,
        startedAt: NOW,
        target: { targetURL: URL, limitRange: false, range: null },
      });
      expect(storedPendingAnalyses()).toEqual([facade().pendingAnalysis()]);
      expect(storedSessionId()).toBe(sessionId);
      expect(locks.isHeldByThisTab(`session-${sessionId}`)).toBe(true);
    });

    it('reports progress', async () => {
      await start();

      server().receive({ type: 'progress', data: 'CLONING' });

      expect(facade().progress()).toBe('CLONING');
    });
  });

  describe('when the analysis succeeds', () => {
    let sessionId: string;

    beforeEach(async () => {
      sessionId = await start();
      vi.setSystemTime(NOW + 60_000);
      server().receive({ type: 'success', data: 'analysis-1' });
      await settle();
    });

    it('notifies the user', () => {
      expect(notifications.sendNotificationSuccess).toHaveBeenCalledExactlyOnceWith(
        'analysisRun.notifications.success',
        { repoName: 'owner/repo' },
      );
    });

    it('adds the analysis to the history', () => {
      expect(history.addAnalysisHistoryEntry).toHaveBeenCalledExactlyOnceWith({
        analysisId: 'analysis-1',
        completedAt: NOW + 60_000,
        target: { targetURL: URL, limitRange: false, range: null },
      });
    });

    it('opens the results', () => {
      expect(results.navigateToAnalysis).toHaveBeenCalledExactlyOnceWith('analysis-1');
    });

    it('forgets the finished analysis', () => {
      expect(facade().isBusy()).toBe(false);
      expect(facade().pendingAnalysis()).toBeNull();
      expect(storedPendingAnalyses()).toEqual([]);
      expect(storedSessionId()).toBeNull();
      expect(locks.isHeld(`session-${sessionId}`)).toBe(false);
    });
  });

  describe('when the server reports an error', () => {
    beforeEach(async () => {
      await start();
      server().receive({ type: 'error', data: 'Repository not found' });
      await settle();
    });

    it('shows the error and notifies the user', () => {
      expect(facade().error()).toBe('Repository not found');
      expect(facade().errorType()).toBe('server');
      expect(facade().isBusy()).toBe(false);
      expect(notifications.sendNotificationError).toHaveBeenCalledExactlyOnceWith(
        'analysisRun.notifications.error',
        { repoName: 'owner/repo' },
      );
    });

    it('forgets the analysis when the user cancels', async () => {
      facade().cancelAnalysis();
      await settle();

      expect(facade().error()).toBeNull();
      expect(facade().pendingAnalysis()).toBeNull();
      expect(storedPendingAnalyses()).toEqual([]);
      expect(notifications.sendNotificationInfo).toHaveBeenCalledExactlyOnceWith(
        'analysisRun.notifications.cancel',
        { repoName: 'owner/repo' },
      );
    });
  });

  describe('when the connection fails', () => {
    let sessionId: string;

    beforeEach(async () => {
      sessionId = await start();
      server().fail();
      await settle();
    });

    it('offers to retry', () => {
      expect(facade().errorType()).toBe('connection');
      expect(facade().isBusy()).toBe(false);
      expect(facade().pendingAnalysis()?.sessionId).toBe(sessionId);
    });

    it('reconnects to the same analysis on retry', () => {
      facade().retryAnalysis();

      expect(FakeWebSocket.instances).toHaveLength(2);
      expect(server().params).toEqual({ sessionId });
      expect(facade().error()).toBeNull();
      expect(facade().isBusy()).toBe(true);
    });
  });

  describe('aborting', () => {
    let sessionId: string;

    beforeEach(async () => {
      sessionId = await start();
      facade().abortAnalysis();
      await settle();
    });

    it('asks the server to abort', () => {
      expect(server().sent).toEqual([{ type: 'abort' }]);
      expect(facade().isAborting()).toBe(true);
    });

    it('forgets the analysis once the server confirms', async () => {
      server().receive({ type: 'aborted' });
      await settle();

      expect(facade().pendingAnalysis()).toBeNull();
      expect(storedPendingAnalyses()).toEqual([]);
      expect(notifications.sendNotificationInfo).toHaveBeenCalledExactlyOnceWith(
        'analysisRun.notifications.abort',
        { repoName: 'owner/repo' },
      );
    });

    it('keeps the analysis for later when the server does not confirm within 5 seconds', async () => {
      await vi.advanceTimersByTimeAsync(5000);
      await settle();

      expect(notifications.sendNotificationWarning).toHaveBeenCalledExactlyOnceWith(
        'analysisRun.notifications.abortError',
        { repoName: 'owner/repo' },
      );
      expect(storedSessionId()).toBeNull();
      expect(storedPendingAnalyses().map((a) => a.sessionId)).toEqual([sessionId]);
      expect(locks.isHeld(`session-${sessionId}`)).toBe(false);
    });
  });

  it('treats aborting before the connection is established as confirmed', async () => {
    facade().startNewAnalysis(WHOLE_HISTORY);
    await settle();

    facade().abortAnalysis();
    await settle();

    expect(server().sent).toEqual([]);
    expect(storedPendingAnalyses()).toEqual([]);
    expect(notifications.sendNotificationInfo).toHaveBeenCalledWith(
      'analysisRun.notifications.abort',
      { repoName: 'owner/repo' },
    );
  });

  describe('after a page reload', () => {
    it('reconnects to the analysis this tab was running', async () => {
      const sessionId = await start();

      reloadTab();
      facade().tryToReconnect();
      await settle();

      expect(server().params).toEqual({ sessionId });
      expect(facade().pendingAnalysis()?.sessionId).toBe(sessionId);
      expect(facade().showModal()).toBe(false);
    });

    it('does nothing when there is nothing to resume', async () => {
      facade().tryToReconnect();
      await settle();

      expect(FakeWebSocket.instances).toEqual([]);
      expect(facade().showModal()).toBe(false);
    });

    it('does not reconnect while already connected', async () => {
      await start();

      facade().tryToReconnect();
      await settle();

      expect(FakeWebSocket.instances).toHaveLength(1);
    });

    it('leaves the analysis to the tab that runs it, e.g. a duplicated tab', async () => {
      savePendingAnalyses(pending('s1'));
      sessionStorage.setItem('sessionId', JSON.stringify('s1'));
      locks.holdInAnotherTab('session-s1');

      facade().tryToReconnect();
      await settle();

      expect(FakeWebSocket.instances).toEqual([]);
      expect(storedSessionId()).toBeNull();
      expect(facade().showModal()).toBe(false);
    });

    it('forgets an analysis that another tab has already finished', async () => {
      sessionStorage.setItem('sessionId', JSON.stringify('s1'));

      facade().tryToReconnect();
      await settle();

      expect(FakeWebSocket.instances).toEqual([]);
      expect(storedSessionId()).toBeNull();
      expect(locks.isHeld('session-s1')).toBe(false);
    });
  });

  describe('an unfinished analysis left by a closed tab', () => {
    it('is offered to the user', async () => {
      savePendingAnalyses(pending('s1'));

      facade().tryToReconnect();
      await settle();

      expect(facade().showModal()).toBe(true);
      expect(facade().pendingAnalysis()).toEqual(pending('s1'));
      expect(locks.isHeldByThisTab('session-s1')).toBe(true);
      expect(FakeWebSocket.instances).toEqual([]);
    });

    it('is skipped while another tab handles it', async () => {
      savePendingAnalyses(pending('s1'), pending('s2', 'https://github.com/owner/other.git'));
      locks.holdInAnotherTab('session-s1');

      facade().tryToReconnect();
      await settle();

      expect(facade().pendingAnalysis()?.sessionId).toBe('s2');
    });

    it('is not offered when every one is handled by another tab', async () => {
      savePendingAnalyses(pending('s1'));
      locks.holdInAnotherTab('session-s1');

      facade().tryToReconnect();
      await settle();

      expect(facade().showModal()).toBe(false);
    });

    it('is not offered when another tab finishes it while this tab waits for its lock', async () => {
      savePendingAnalyses(pending('s1'));
      locks.beforeGrant = () => savePendingAnalyses();

      facade().tryToReconnect();
      await settle();

      expect(facade().showModal()).toBe(false);
      expect(locks.isHeld('session-s1')).toBe(false);
    });

    it('is resumed on request', async () => {
      savePendingAnalyses(pending('s1'));
      facade().tryToReconnect();
      await settle();

      facade().resumeAnalysis();

      expect(server().params).toEqual({ sessionId: 's1' });
      expect(storedSessionId()).toBe('s1');
      expect(facade().showModal()).toBe(false);
    });

    it('is forgotten when abandoned, and the next one is offered', async () => {
      savePendingAnalyses(pending('s1'), pending('s2', 'https://github.com/owner/other.git'));
      facade().tryToReconnect();
      await settle();

      facade().abandonAnalysis();
      await settle();

      expect(notifications.sendNotificationInfo).toHaveBeenCalledExactlyOnceWith(
        'analysisRun.notifications.abandon',
        { repoName: 'owner/repo' },
      );
      expect(storedPendingAnalyses().map((a) => a.sessionId)).toEqual(['s2']);
      expect(facade().pendingAnalysis()?.sessionId).toBe('s2');
      expect(facade().showModal()).toBe(true);
    });

    it('closes the offer once the last one is abandoned', async () => {
      savePendingAnalyses(pending('s1'));
      facade().tryToReconnect();
      await settle();

      facade().abandonAnalysis();
      await settle();

      expect(facade().showModal()).toBe(false);
      expect(storedPendingAnalyses()).toEqual([]);
    });
  });
});
