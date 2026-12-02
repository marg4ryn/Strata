import { InjectionToken } from '@angular/core';

export interface CacheConfig {
  /** How many analyses keep their results cached. The least recently used are evicted. */
  maxCaches: number;
  registryCacheName: string;
  registryKey: string;
}

export const CACHE_CONFIG = new InjectionToken<CacheConfig>('CACHE_CONFIG', {
  factory: () => ({
    maxCaches: 5,
    registryCacheName: '__cache-registry__',
    registryKey: '/registry',
  }),
});
