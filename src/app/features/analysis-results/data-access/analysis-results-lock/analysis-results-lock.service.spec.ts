import { TestBed } from '@angular/core/testing';
import { MockService } from 'ng-mocks';

import { ContextLogger, LoggerService } from '@app/core/logger';
import { FakeLockManager } from '../analysis-results-testing/analysis-results-testing.utils';
import { AnalysisResultsLockService } from './analysis-results-lock.service';

function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve!: () => void;
  const promise = new Promise<void>((res) => (resolve = res));
  return { promise, resolve };
}

describe('AnalysisResultsLockService', () => {
  let service: AnalysisResultsLockService;
  let locks: FakeLockManager;

  const name = 'registry';

  beforeEach(() => {
    locks = new FakeLockManager();
    vi.stubGlobal('navigator', { ...navigator, locks });

    TestBed.configureTestingModule({
      providers: [
        {
          provide: LoggerService,
          useValue: MockService(LoggerService, { withContext: () => MockService(ContextLogger) }),
        },
      ],
    });

    service = TestBed.inject(AnalysisResultsLockService);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('runs the callback while holding the Web Lock and returns its value', async () => {
    const result = service.runExclusive(name, async () => locks.isHeld(name));

    await expect(result).resolves.toBe(true);
    expect(locks.isHeld(name)).toBe(false);
  });

  it('runs callbacks for the same name one at a time', async () => {
    const events: string[] = [];
    const gate = deferred();

    const first = service.runExclusive(name, async () => {
      events.push('first:start');
      await gate.promise;
      events.push('first:end');
    });
    const second = service.runExclusive(name, async () => {
      events.push('second');
    });

    await vi.waitFor(() => expect(events).toEqual(['first:start']));
    gate.resolve();
    await Promise.all([first, second]);

    expect(events).toEqual(['first:start', 'first:end', 'second']);
  });

  it('runs callbacks for different names independently', async () => {
    const gate = deferred();
    const blocked = service.runExclusive('a', () => gate.promise);

    await expect(service.runExclusive('b', async () => 'done')).resolves.toBe('done');

    gate.resolve();
    await blocked;
  });

  it('propagates an error from the callback and releases the lock', async () => {
    await expect(
      service.runExclusive(name, async () => {
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');

    await expect(service.runExclusive(name, async () => 'next')).resolves.toBe('next');
  });

  it('runs the callback without a lock when the Web Locks API is not supported', async () => {
    vi.stubGlobal('navigator', {});

    await expect(service.runExclusive(name, async () => 'done')).resolves.toBe('done');
  });
});
