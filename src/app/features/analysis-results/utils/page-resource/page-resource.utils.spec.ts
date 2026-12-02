import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { pageResource } from './page-resource.utils';

describe('pageResource', () => {
  const key = signal('a');
  const load = vi.fn(async () => `data of ${key()}`);

  beforeEach(() => {
    key.set('a');
    load.mockClear();
  });

  function create() {
    return TestBed.runInInjectionContext(() => pageResource(load, key));
  }

  it('exposes the loaded value', async () => {
    const page = create();

    await vi.waitFor(() => expect(page.value()).toBe('data of a'));
    expect(load).toHaveBeenCalledOnce();
  });

  it('loads again when the key changes', async () => {
    const page = create();
    await vi.waitFor(() => expect(page.value()).toBe('data of a'));

    key.set('b');

    await vi.waitFor(() => expect(page.value()).toBe('data of b'));
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('exposes a failed load as an error', async () => {
    load.mockRejectedValueOnce(new Error('offline'));
    const page = create();

    await vi.waitFor(() => expect(page.error()).toEqual(new Error('offline')));
  });
});
