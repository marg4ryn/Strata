/**
 * Test doubles for the browser APIs at the boundary of the analysis results: the Cache API,
 * which survives page reloads, and Web Locks, shared with other browser tabs. Install them with
 * `vi.stubGlobal` in specs.
 */

/** One named cache. Stores response bodies as text, so each match returns a fresh Response. */
export class FakeCache {
  private readonly entries = new Map<string, string>();

  async match(key: string): Promise<Response | undefined> {
    const body = this.entries.get(key);
    return body === undefined ? undefined : new Response(body);
  }

  async put(key: string, response: Response): Promise<void> {
    this.entries.set(key, await response.text());
  }

  async delete(key: string): Promise<boolean> {
    return this.entries.delete(key);
  }

  keys(): string[] {
    return [...this.entries.keys()];
  }
}

/** The browser's CacheStorage (`caches`), shared by every tab of the origin. */
export class FakeCacheStorage {
  private readonly cachesByName = new Map<string, FakeCache>();

  async open(name: string): Promise<FakeCache> {
    return this.cache(name);
  }

  async delete(name: string): Promise<boolean> {
    return this.cachesByName.delete(name);
  }

  /** Synchronous access for setting up and inspecting the stored state. */
  cache(name: string): FakeCache {
    let cache = this.cachesByName.get(name);
    if (!cache) {
      cache = new FakeCache();
      this.cachesByName.set(name, cache);
    }
    return cache;
  }

  names(): string[] {
    return [...this.cachesByName.keys()];
  }

  /** Stores a raw body, e.g. a corrupted entry. */
  async write(name: string, key: string, body: string): Promise<void> {
    await this.cache(name).put(key, new Response(body));
  }

  async read(name: string, key: string): Promise<unknown> {
    const response = await this.cache(name).match(key);
    return response?.json();
  }
}

type LockCallback<T> = (lock: { name: string }) => Promise<T>;

/** A Web Locks manager that grants exclusive locks in request order, like the browser. */
export class FakeLockManager {
  private readonly queues = new Map<string, Promise<unknown>>();
  private readonly held = new Set<string>();

  request<T>(name: string, _options: { mode?: string }, callback: LockCallback<T>): Promise<T> {
    const previous = this.queues.get(name) ?? Promise.resolve();
    const result = previous.then(async () => {
      this.held.add(name);
      try {
        return await callback({ name });
      } finally {
        this.held.delete(name);
      }
    });
    this.queues.set(
      name,
      result.catch(() => undefined),
    );
    return result;
  }

  isHeld(name: string): boolean {
    return this.held.has(name);
  }
}
