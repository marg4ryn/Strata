import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { InteractivityChecker } from '@angular/cdk/a11y';
import { OverlayContainer } from '@angular/cdk/overlay';
import { provideRouter } from '@angular/router';
import { MockService } from 'ng-mocks';

import { ContextLogger, LoggerService } from '@app/core/logger';
import { getTranslocoModule } from '@app/core/transloco';
import { AnalysisHistoryFacade } from '@app/features/analysis-history';
import { AnalysisResultsFacade } from '@app/features/analysis-results';
import { NotificationsFacade } from '@app/features/notifications';
import { AnalysisRunFacade } from '../../analysis-run.facade';
import type { PendingAnalysis } from '../../analysis-run.model';
import {
  FakeLockManager,
  FakeWebSocket,
} from '../../data-access/analysis-run-testing/analysis-run-testing.utils';
import { AnalysisRunPageComponent } from './analysis-run-page.component';

const URL = 'https://github.com/owner/repo.git';

/**
 * The page is tested end to end through its UI, with the real facade and services. The
 * boundaries are faked: the analysis server (WebSocket), other browser tabs (Web Locks),
 * the clock, the other features' facades and the console.
 */
describe('AnalysisRunPageComponent', () => {
  let fixture: ComponentFixture<AnalysisRunPageComponent>;
  let overlay: HTMLElement;
  let results: { navigateToAnalysis: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    vi.setSystemTime(new Date(2026, 0, 15, 12, 0));
    FakeWebSocket.instances = [];
    vi.stubGlobal('WebSocket', FakeWebSocket);
    vi.stubGlobal('navigator', { ...navigator, locks: new FakeLockManager() });

    results = { navigateToAnalysis: vi.fn() };

    TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
      providers: [
        provideRouter([]),
        { provide: AnalysisResultsFacade, useValue: results },
        { provide: AnalysisHistoryFacade, useValue: { addAnalysisHistoryEntry: vi.fn() } },
        {
          provide: NotificationsFacade,
          useValue: MockService(NotificationsFacade),
        },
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

    overlay = TestBed.inject(OverlayContainer).getContainerElement();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    localStorage.clear();
    sessionStorage.clear();
  });

  async function open(): Promise<void> {
    fixture = TestBed.createComponent(AnalysisRunPageComponent);
    await advance(0);
  }

  /** Moves the clock forward and lets the page react. */
  async function advance(ms: number): Promise<void> {
    await vi.advanceTimersByTimeAsync(ms);
    TestBed.tick();
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();
  }

  function page(): HTMLElement {
    return fixture.nativeElement;
  }

  /** Which of the page's views is shown. */
  function view(): string {
    const views = [
      'app-analysis-target-form',
      'app-analysis-progress-spinner',
      'app-analysis-error-modal',
      'app-analysis-unfinished-modal',
    ];
    return views.filter((selector) => page().querySelector(selector)).join(', ');
  }

  function progressLabel(): string | undefined {
    return page().querySelector('.loading__label')?.textContent ?? undefined;
  }

  function button(label: string): HTMLButtonElement {
    const found = Array.from(page().querySelectorAll<HTMLButtonElement>('button')).find(
      (candidate) => candidate.textContent?.trim() === label,
    );
    if (!found) throw new Error(`No "${label}" button`);
    return found;
  }

  async function confirmDialog(): Promise<void> {
    const confirm = Array.from(
      overlay.querySelectorAll<HTMLButtonElement>('[role="dialog"] button'),
    ).find((candidate) => candidate.textContent?.trim() === 'Confirm')!;
    confirm.click();
    await advance(0);
  }

  function server(): FakeWebSocket {
    return FakeWebSocket.latest();
  }

  /** Fills in the form and submits it, then waits until the server is connected. */
  async function startAnalysis(): Promise<void> {
    const input = page().querySelector<HTMLInputElement>('#analysisTargetURL')!;
    input.value = URL;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));
    await advance(300);
    page().querySelector('form')!.requestSubmit();
    await advance(0);
    server().accept();
  }

  it('starts with the analysis form', async () => {
    await open();

    expect(view()).toBe('app-analysis-target-form');
  });

  describe('running an analysis', () => {
    beforeEach(async () => {
      await open();
      await startAnalysis();
    });

    it('connects to the server with the submitted repository', () => {
      expect(server().params['repositoryUrl']).toBe(URL);
    });

    it('shows the progress only after 300ms, so quick answers do not flash', async () => {
      expect(view()).toBe('app-analysis-target-form');

      await advance(300);

      expect(view()).toBe('app-analysis-progress-spinner');
      expect(progressLabel()).toBe('Connecting...');
    });

    it('keeps each progress message for at least 800ms, so it can be read', async () => {
      await advance(300);
      server().receive({ type: 'progress', data: 'CLONING' });

      await advance(799);
      expect(progressLabel()).toBe('Connecting...');

      await advance(1);
      expect(progressLabel()).toBe('Cloning...');
    });

    it('shows a progress message at once when the last one was shown long enough', async () => {
      await advance(300);
      server().receive({ type: 'progress', data: 'CLONING' });
      await advance(5000);

      server().receive({ type: 'progress', data: 'ANALYZING' });
      await advance(0);

      expect(progressLabel()).toBe('Analyzing...');
    });

    it('shows the latest message when several come quickly, without waiting for them to stop', async () => {
      await advance(300);
      server().receive({ type: 'progress', data: 'CLONING' });
      await advance(800);

      server().receive({ type: 'progress', data: 'UPDATING' });
      await advance(0);
      server().receive({ type: 'progress', data: 'PROCESSING_DATA' });
      await advance(600);
      server().receive({ type: 'progress', data: 'ANALYZING' });
      await advance(199);
      expect(progressLabel()).toBe('Cloning...');

      // Cloning was shown for 800ms; the messages in between are skipped.
      await advance(1);
      expect(progressLabel()).toBe('Analyzing...');
    });

    it('opens the results when the analysis succeeds', async () => {
      await advance(300);
      server().receive({ type: 'success', data: 'analysis-1' });
      await advance(1000);

      expect(results.navigateToAnalysis).toHaveBeenCalledExactlyOnceWith('analysis-1');
      expect(view()).toBe('app-analysis-target-form');
    });

    it('shows an error straight away when it comes before the progress', async () => {
      server().receive({ type: 'error', data: 'Repository not found' });
      await advance(0);

      expect(view()).toBe('app-analysis-error-modal');
      expect(page().querySelector('.error-message')!.textContent).toBe('Repository not found');
    });

    it('keeps the progress visible for at least a second', async () => {
      await advance(300);
      server().receive({ type: 'error', data: 'Repository not found' });

      await advance(999);
      expect(view()).toBe('app-analysis-progress-spinner');

      await advance(1);
      expect(view()).toBe('app-analysis-error-modal');
    });

    it('returns to the form when the user cancels after an error', async () => {
      server().receive({ type: 'error', data: 'Repository not found' });
      await advance(0);

      button('Cancel').click();
      await advance(0);

      expect(view()).toBe('app-analysis-target-form');
    });

    it('reconnects when the user retries after a connection error', async () => {
      server().fail();
      await advance(0);
      expect(view()).toBe('app-analysis-error-modal');

      button('Retry').click();
      await advance(0);

      expect(FakeWebSocket.instances).toHaveLength(2);
      expect(view()).toBe('app-analysis-progress-spinner');
    });

    it('aborts the analysis after confirmation', async () => {
      await advance(300);

      button('Abort').click();
      await advance(0);
      await confirmDialog();

      expect(server().sent).toEqual([{ type: 'abort' }]);
      expect(button('Aborting...').disabled).toBe(true);

      server().receive({ type: 'aborted' });
      await advance(1000);

      expect(view()).toBe('app-analysis-target-form');
    });
  });

  describe('an unfinished analysis left by a closed tab', () => {
    const pending: PendingAnalysis = {
      sessionId: 's1',
      startedAt: new Date(2026, 0, 15, 11, 0).getTime(),
      target: { targetURL: URL, limitRange: false, range: null },
    };

    beforeEach(async () => {
      localStorage.setItem('pendingAnalyses', JSON.stringify([pending]));
      TestBed.inject(AnalysisRunFacade).tryToReconnect();
      await open();
    });

    it('is offered to the user', () => {
      expect(view()).toBe('app-analysis-unfinished-modal');
      expect(page().textContent).toContain(URL);
    });

    it('is resumed on request', async () => {
      button('Resume').click();
      await advance(0);

      expect(server().params).toEqual({ sessionId: 's1' });
    });

    it('is dropped after confirmation', async () => {
      button('Abandon').click();
      await advance(0);
      await confirmDialog();

      expect(view()).toBe('app-analysis-target-form');
      expect(localStorage.getItem('pendingAnalyses')).toBeNull();
    });
  });
});
