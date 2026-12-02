import { TestBed } from '@angular/core/testing';
import { MockService } from 'ng-mocks';

import { ContextLogger, LoggerService } from '@app/core/logger';
import {
  FakeCacheStorage,
  FakeLockManager,
} from '../analysis-results-testing/analysis-results-testing.utils';
import { AnalysisResultsCachedFetcherService } from './analysis-results-cached-fetcher.service';
import { CACHE_CONFIG } from './cache.config';
import type { CacheConfig } from './cache.config';

const CONFIG: CacheConfig = { maxCaches: 2, registryCacheName: 'registry', registryKey: '/r' };
const DATA = { value: 1 };

/**
 * Caching, reloads and eviction are tested through AnalysisResultsFacade. This spec covers
 * the edge cases: a broken or missing Cache API, a corrupted registry and concurrent use.
 */
describe('AnalysisResultsCachedFetcherService', () => {
  let service: AnalysisResultsCachedFetcherService;
  let caches: FakeCacheStorage;
  let locks: FakeLockManager;

  beforeEach(() => {
    caches = new FakeCacheStorage();
    vi.stubGlobal('caches', caches);
    locks = new FakeLockManager();
    vi.stubGlobal('navigator', { ...navigator, locks });

    TestBed.configureTestingModule({
      providers: [
        { provide: CACHE_CONFIG, useValue: CONFIG },
        {
          provide: LoggerService,
          useValue: MockService(LoggerService, { withContext: () => MockService(ContextLogger) }),
        },
      ],
    });

    service = TestBed.inject(AnalysisResultsCachedFetcherService);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function fetchData() {
    return vi.fn().mockResolvedValue(DATA);
  }

  function registry(): Promise<unknown> {
    return caches.read(CONFIG.registryCacheName, CONFIG.registryKey);
  }

  async function registeredNames(): Promise<string[]> {
    return ((await registry()) as { cacheName: string }[]).map((entry) => entry.cacheName);
  }

  describe('cached data', () => {
    it('fetches when the Cache API is not available', async () => {
      vi.stubGlobal('caches', undefined);
      const fetchFn = fetchData();

      await expect(service.getOrFetch('a', '/key', fetchFn)).resolves.toEqual(DATA);
      expect(fetchFn).toHaveBeenCalledOnce();
    });

    it('fetches when the cache cannot be read', async () => {
      vi.spyOn(caches.cache('a'), 'match').mockRejectedValue(new Error('boom'));
      await caches.write('a', '/key', JSON.stringify({ value: 'stale' }));

      await expect(service.getOrFetch('a', '/key', fetchData())).resolves.toEqual(DATA);
    });

    it('replaces a corrupted entry with fresh data', async () => {
      await caches.write('a', '/key', 'not json');

      await expect(service.getOrFetch('a', '/key', fetchData())).resolves.toEqual(DATA);
      await expect(caches.read('a', '/key')).resolves.toEqual(DATA);
    });

    it('fetches when a corrupted entry cannot be removed', async () => {
      await caches.write('a', '/key', 'not json');
      vi.spyOn(caches.cache('a'), 'delete').mockRejectedValue(new Error('boom'));

      await expect(service.getOrFetch('a', '/key', fetchData())).resolves.toEqual(DATA);
    });

    it('returns the fetched data when it cannot be stored', async () => {
      vi.spyOn(caches.cache('a'), 'put').mockRejectedValue(new Error('quota exceeded'));
      const fetchFn = fetchData();

      await expect(service.getOrFetch('a', '/key', fetchFn)).resolves.toEqual(DATA);
      await expect(service.getOrFetch('a', '/key', fetchFn)).resolves.toEqual(DATA);
      expect(fetchFn).toHaveBeenCalledTimes(2);
    });

    it('propagates a failed fetch', async () => {
      const fetchFn = vi.fn().mockRejectedValue(new Error('offline'));

      await expect(service.getOrFetch('a', '/key', fetchFn)).rejects.toThrow('offline');
    });
  });

  describe('concurrent calls', () => {
    it('share one fetch for the same entry', async () => {
      const fetchFn = fetchData();

      const results = await Promise.all([
        service.getOrFetch('a', '/key', fetchFn),
        service.getOrFetch('a', '/key', fetchFn),
      ]);

      expect(results).toEqual([DATA, DATA]);
      expect(fetchFn).toHaveBeenCalledOnce();
    });

    it.each([
      { case: 'keys', other: ['a', '/other'] },
      { case: 'caches', other: ['b', '/key'] },
    ])('fetch separately for different $case', async ({ other: [cacheName, cacheKey] }) => {
      const fetchFn = fetchData();

      await Promise.all([
        service.getOrFetch('a', '/key', fetchFn),
        service.getOrFetch(cacheName, cacheKey, fetchFn),
      ]);

      expect(fetchFn).toHaveBeenCalledTimes(2);
    });

    it('share a failure, and the next call fetches again', async () => {
      const fetchFn = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(DATA);

      const results = await Promise.allSettled([
        service.getOrFetch('a', '/key', fetchFn),
        service.getOrFetch('a', '/key', fetchFn),
      ]);

      expect(results.map((result) => result.status)).toEqual(['rejected', 'rejected']);
      await expect(service.getOrFetch('a', '/key', fetchFn)).resolves.toEqual(DATA);
      expect(fetchFn).toHaveBeenCalledTimes(2);
    });
  });

  describe('registry', () => {
    it('keeps the caches in order of use', async () => {
      await service.getOrFetch('a', '/key', fetchData());
      await service.getOrFetch('b', '/key', fetchData());
      await service.getOrFetch('a', '/key', fetchData());

      await expect(registeredNames()).resolves.toEqual(['b', 'a']);
    });

    it('evicts the least recently used cache even when all were used at the same time', async () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      try {
        await service.getOrFetch('a', '/key', fetchData());
        await service.getOrFetch('b', '/key', fetchData());
        await service.getOrFetch('a', '/key', fetchData());
        await service.getOrFetch('c', '/key', fetchData());
      } finally {
        vi.useRealTimers();
      }

      await expect(registeredNames()).resolves.toEqual(['a', 'c']);
      expect(caches.names()).not.toContain('b');
    });

    it('does not lose concurrent updates', async () => {
      await Promise.all(['a', 'b'].map((name) => service.getOrFetch(name, '/key', fetchData())));

      await expect(registeredNames()).resolves.toEqual(expect.arrayContaining(['a', 'b']));
    });

    it('updates the registry under its Web Lock', async () => {
      const held: boolean[] = [];
      const write = caches
        .cache(CONFIG.registryCacheName)
        .put.bind(caches.cache(CONFIG.registryCacheName));
      vi.spyOn(caches.cache(CONFIG.registryCacheName), 'put').mockImplementation((key, value) => {
        held.push(locks.isHeld(CONFIG.registryCacheName));
        return write(key, value);
      });

      await service.getOrFetch('a', '/key', fetchData());

      expect(held).toEqual([true]);
    });

    it.each([
      { case: 'not JSON', body: 'not json' },
      { case: 'not a list', body: '{}' },
    ])('repairs a registry that is $case', async ({ body }) => {
      await caches.write(CONFIG.registryCacheName, CONFIG.registryKey, body);

      await expect(service.getOrFetch('a', '/key', fetchData())).resolves.toEqual(DATA);
      await expect(registeredNames()).resolves.toEqual(['a']);
    });

    it('returns the data when the registry cannot be stored', async () => {
      vi.spyOn(caches.cache(CONFIG.registryCacheName), 'put').mockRejectedValue(new Error('boom'));

      await expect(service.getOrFetch('a', '/key', fetchData())).resolves.toEqual(DATA);
    });

    it('returns the data when an evicted cache cannot be deleted', async () => {
      vi.spyOn(caches, 'delete').mockRejectedValue(new Error('boom'));
      await service.getOrFetch('a', '/key', fetchData());
      await service.getOrFetch('b', '/key', fetchData());

      await expect(service.getOrFetch('c', '/key', fetchData())).resolves.toEqual(DATA);
    });

    it('returns the data when the lock request fails', async () => {
      vi.spyOn(locks, 'request').mockRejectedValue(new Error('boom'));

      await expect(service.getOrFetch('a', '/key', fetchData())).resolves.toEqual(DATA);
    });
  });
});
