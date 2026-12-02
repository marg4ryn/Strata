import { Service, inject } from '@angular/core';

import { injectLogger } from '@app/core/logger';
import { AnalysisResultsLockService } from '../analysis-results-lock/analysis-results-lock.service';
import { CACHE_CONFIG } from './cache.config';

interface CacheRegistryEntry {
  cacheName: string;
  lastUsed: number;
}

@Service()
export class AnalysisResultsCachedFetcherService {
  private readonly logger = injectLogger('AnalysisResultsCachedFetcherService');
  private readonly locker = inject(AnalysisResultsLockService);
  private readonly config = inject(CACHE_CONFIG);

  /** Loads in progress in this tab, so concurrent calls for the same entry share one request. */
  private readonly inFlight = new Map<string, Promise<unknown>>();

  getOrFetch<T>(cacheName: string, cacheKey: string, fetchFn: () => Promise<T>): Promise<T> {
    const id = JSON.stringify([cacheName, cacheKey]);
    const pending = this.inFlight.get(id);

    if (pending) {
      this.logger.debug('Joined a load in progress', { cacheName, cacheKey });
      return pending as Promise<T>;
    }

    // Removed once settled, so a failed load is retried by the next call.
    const load = this.load(cacheName, cacheKey, fetchFn).finally(() => this.inFlight.delete(id));
    this.inFlight.set(id, load);
    return load;
  }

  private async load<T>(
    cacheName: string,
    cacheKey: string,
    fetchFn: () => Promise<T>,
  ): Promise<T> {
    const cached = await this.tryReadFromCache<T>(cacheName, cacheKey);
    await this.touchRegistry(cacheName);

    if (cached !== null) {
      this.logger.debug('Cache hit', { cacheName, cacheKey });
      return cached;
    }

    const data = await fetchFn();
    await this.tryWriteToCache<T>(cacheName, cacheKey, data);
    this.logger.debug('Cache miss - data fetched and stored', { cacheName, cacheKey });
    return data;
  }

  private async tryReadFromCache<T>(cacheName: string, cacheKey: string): Promise<T | null> {
    let cache: Cache;

    try {
      cache = await caches.open(cacheName);
    } catch (error) {
      this.logger.warn('Failed to open cache', { cacheName, error });
      return null;
    }

    let response: Response | undefined;

    try {
      response = await cache.match(cacheKey);
    } catch (error) {
      this.logger.warn('Failed to read key from cache', { cacheKey, error });
      return null;
    }

    if (!response) {
      return null;
    }

    try {
      return (await response.json()) as T;
    } catch (error) {
      this.logger.warn('Failed to parse cached data, clearing corrupted entry', {
        cacheKey,
        error,
      });
      await this.deleteCacheKey(cache, cacheKey);
      return null;
    }
  }

  private async tryWriteToCache<T>(cacheName: string, cacheKey: string, data: T): Promise<void> {
    try {
      const cache = await caches.open(cacheName);
      const response = new Response(JSON.stringify(data));
      await cache.put(cacheKey, response);
    } catch (error) {
      this.logger.warn('Failed to save to cache', { cacheName, cacheKey, error });
    }
  }

  private async touchRegistry(cacheName: string): Promise<void> {
    try {
      // Other tabs update the same registry, so read-modify-write it under a lock.
      await this.locker.runExclusive(this.config.registryCacheName, async () => {
        // The registry is kept in order of use, so entries used within the same millisecond
        // are still evicted oldest first.
        const registry = (await this.readRegistry()).filter((e) => e.cacheName !== cacheName);
        registry.push({ cacheName, lastUsed: Date.now() });

        await this.enforceMaxCaches(registry);
      });
    } catch (error) {
      this.logger.warn('Failed to update cache registry', { cacheName, error });
    }
  }

  private async enforceMaxCaches(registry: CacheRegistryEntry[]): Promise<void> {
    const overflow = Math.max(0, registry.length - this.config.maxCaches);
    const evicted = [...registry].sort((a, b) => a.lastUsed - b.lastUsed).slice(0, overflow);

    await this.writeRegistry(registry.filter((e) => !evicted.includes(e)));

    for (const { cacheName } of evicted) {
      await this.deleteCacheName(cacheName);
    }

    if (evicted.length > 0) {
      this.logger.debug('Evicted old caches to enforce limits', { evictedCount: evicted.length });
    }
  }

  private async readRegistry(): Promise<CacheRegistryEntry[]> {
    try {
      const cache = await caches.open(this.config.registryCacheName);
      const response = await cache.match(this.config.registryKey);
      if (!response) return [];
      const registry: unknown = await response.json();
      // The registry must be a list. Anything else is treated as empty, so the next write replaces it.
      return Array.isArray(registry) ? (registry as CacheRegistryEntry[]) : [];
    } catch (error) {
      this.logger.warn('Failed to read cache registry', { error });
      return [];
    }
  }

  private async writeRegistry(registry: CacheRegistryEntry[]): Promise<void> {
    try {
      const cache = await caches.open(this.config.registryCacheName);
      await cache.put(this.config.registryKey, new Response(JSON.stringify(registry)));
    } catch (error) {
      this.logger.warn('Failed to save cache registry', { error });
    }
  }

  private async deleteCacheKey(cache: Cache, cacheKey: string): Promise<void> {
    try {
      await cache.delete(cacheKey);
    } catch (error) {
      this.logger.warn('Failed to delete cache key', { cacheKey, error });
    }
  }

  private async deleteCacheName(cacheName: string): Promise<void> {
    try {
      await caches.delete(cacheName);
    } catch (error) {
      this.logger.warn('Failed to delete cache', { cacheName, error });
    }
  }
}
