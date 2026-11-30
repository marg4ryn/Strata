import { TestBed } from '@angular/core/testing';
import { MockService } from 'ng-mocks';

import { ContextLogger, LoggerService } from '@app/core/logger';
import { FakeLockManager } from '../analysis-run-testing/analysis-run-testing.utils';
import { AnalysisRunLockService } from './analysis-run-lock.service';

describe('AnalysisRunLockService', () => {
  let service: AnalysisRunLockService;
  let locks: FakeLockManager;

  const sessionId = '123';
  const lockName = `session-${sessionId}`;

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

    service = TestBed.inject(AnalysisRunLockService);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('lock', () => {
    it('takes a free session and holds its Web Lock', async () => {
      await expect(service.lock(sessionId)).resolves.toBe(true);
      expect(locks.isHeldByThisTab(lockName)).toBe(true);
    });

    it('locks different sessions independently', async () => {
      await expect(service.lock('a')).resolves.toBe(true);
      await expect(service.lock('b')).resolves.toBe(true);
    });

    it('does not take a session twice in the same tab', async () => {
      await service.lock(sessionId);

      await expect(service.lock(sessionId)).resolves.toBe(false);
    });

    it('does not take a session held by another tab', async () => {
      locks.holdInAnotherTab(lockName);

      await expect(service.lock(sessionId)).resolves.toBe(false);
    });

    it('fails safely when the Web Locks API is not supported', async () => {
      vi.stubGlobal('navigator', {});

      await expect(service.lock(sessionId)).resolves.toBe(false);
    });

    it('fails safely when the lock request fails', async () => {
      vi.spyOn(locks, 'request').mockRejectedValue(new Error('boom'));

      await expect(service.lock(sessionId)).resolves.toBe(false);
    });
  });

  describe('unlock', () => {
    it('releases the Web Lock', async () => {
      await service.lock(sessionId);

      expect(service.unlock(sessionId)).toBe(true);
      await vi.waitFor(() => expect(locks.isHeld(lockName)).toBe(false));
    });

    it('allows taking the session again', async () => {
      await service.lock(sessionId);
      service.unlock(sessionId);
      await vi.waitFor(() => expect(locks.isHeld(lockName)).toBe(false));

      await expect(service.lock(sessionId)).resolves.toBe(true);
    });

    it('does nothing for a session that is not held', () => {
      expect(service.unlock(sessionId)).toBe(false);
    });

    it('does nothing on a second unlock', async () => {
      await service.lock(sessionId);
      service.unlock(sessionId);

      expect(service.unlock(sessionId)).toBe(false);
    });
  });
});
