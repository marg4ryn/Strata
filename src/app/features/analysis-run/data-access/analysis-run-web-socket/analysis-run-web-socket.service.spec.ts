import { TestBed } from '@angular/core/testing';
import { MockService } from 'ng-mocks';

import { environment } from '@env/environment';
import { ContextLogger, LoggerService } from '@app/core/logger';
import { FakeWebSocket } from '../analysis-run-testing/analysis-run-testing.utils';
import { AnalysisRunStoreService } from '../analysis-run-store/analysis-run-store.service';
import { AnalysisRunWebSocketService } from './analysis-run-web-socket.service';

/**
 * The regular flows (progress, success, errors, abort) are tested through AnalysisRunFacade.
 * This spec covers the connection's edge cases.
 */
describe('AnalysisRunWebSocketService', () => {
  let service: AnalysisRunWebSocketService;
  let store: AnalysisRunStoreService;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    FakeWebSocket.instances = [];
    vi.stubGlobal('WebSocket', FakeWebSocket);

    TestBed.configureTestingModule({
      providers: [
        {
          provide: LoggerService,
          useValue: MockService(LoggerService, { withContext: () => MockService(ContextLogger) }),
        },
      ],
    });

    service = TestBed.inject(AnalysisRunWebSocketService);
    store = TestBed.inject(AnalysisRunStoreService);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  function server(): FakeWebSocket {
    return FakeWebSocket.latest();
  }

  function state() {
    return {
      busy: store.isBusy(),
      progress: store.progress(),
      result: store.result(),
      error: store.error(),
      errorType: store.errorType(),
    };
  }

  it('connects to the analysis endpoint over WebSocket without params', () => {
    service.connect();

    expect(server().url).toBe(`${environment.apiUrl.replace(/^http/, 'ws')}/analysis`);
  });

  it('ignores unknown messages', () => {
    service.connect();
    server().accept();

    server().receive({ type: 'unknown' });

    expect(state()).toEqual({
      busy: true,
      progress: null,
      result: null,
      error: null,
      errorType: null,
    });
  });

  it('treats an unreadable message as a server error and disconnects', () => {
    service.connect();
    server().accept();

    server().receiveRaw('not json');

    expect(state()).toMatchObject({
      busy: false,
      error: 'Failed to parse message',
      errorType: 'server',
    });
    expect(server().readyState).toBe(FakeWebSocket.CLOSED);
  });

  it('falls back to a generic message when the server error has none', () => {
    service.connect();
    server().accept();

    server().receive({ type: 'error', data: '' });

    expect(state()).toMatchObject({ error: 'Server error', errorType: 'server' });
  });

  it('does not report the connection error caused by aborting', () => {
    service.connect();
    void service.abort();

    server().fail();

    expect(state()).toMatchObject({ busy: false, error: null, errorType: null });
  });

  it('resolves a pending abort as not confirmed when the result arrives first', async () => {
    service.connect();
    server().accept();
    const aborted = service.abort();

    server().receive({ type: 'success', data: 'analysis-1' });

    await expect(aborted).resolves.toBe(false);
    expect(store.result()).toBe('analysis-1');
  });

  it('cannot abort before connecting', async () => {
    await expect(service.abort()).resolves.toBe(false);
  });

  it('cannot abort a connection that is already closing', async () => {
    service.connect();
    server().readyState = FakeWebSocket.CLOSING;

    await expect(service.abort()).resolves.toBe(false);
    expect(server().sent).toEqual([]);
  });
});
