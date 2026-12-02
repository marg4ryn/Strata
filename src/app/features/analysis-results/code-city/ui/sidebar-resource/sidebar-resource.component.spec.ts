import { Component, resource } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import { getTranslocoModule } from '@app/core/transloco';
import { SidebarResourceComponent } from './sidebar-resource.component';

/**
 * Like a Code City page: its own data, and its list inside the sidebar resource. The projected
 * list is evaluated even while it is not shown, so it reads the value only once there is one,
 * as the pages do.
 */
@Component({
  imports: [SidebarResourceComponent],
  template: `<h3>Hotspots</h3>
    <app-sidebar-resource [data]="data">
      <ul class="list">
        <li>{{ data.hasValue() ? data.value() : '' }}</li>
      </ul>
    </app-sidebar-resource>`,
})
class PageComponent {
  readonly data = resource({ loader: () => load() });
}

let load: () => Promise<string>;

/** A load that ends when the test says so. */
function pendingLoad() {
  let resolve!: (value: string) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<string>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('SidebarResourceComponent', () => {
  let fixture: ComponentFixture<PageComponent>;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    TestBed.configureTestingModule({ imports: [getTranslocoModule()] });
  });

  afterEach(() => {
    fixture.destroy();
    vi.useRealTimers();
  });

  function open(): void {
    fixture = TestBed.createComponent(PageComponent);
    fixture.detectChanges();
  }

  async function after(ms: number): Promise<void> {
    await vi.advanceTimersByTimeAsync(ms);
    TestBed.tick();
    fixture.detectChanges();
  }

  function page(): HTMLElement {
    return fixture.nativeElement;
  }

  function text(selector: string): string | null {
    return page().querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim() ?? null;
  }

  it('shows the content once the data has loaded', async () => {
    load = async () => 'main.ts';
    open();

    await after(0);

    expect(text('.list')).toBe('main.ts');
    expect(text('[role="status"]')).toBeNull();
  });

  it('shows nothing for a quick load, and a loader for a slow one', async () => {
    const pending = pendingLoad();
    load = () => pending.promise;
    open();

    await after(199);
    expect(text('[role="status"]')).toBeNull();
    expect(text('.list')).toBeNull();

    await after(1);
    expect(text('[role="status"]')).toBe('Loading...');
  });

  it('keeps the loader for its minimum display time, then shows the content', async () => {
    const pending = pendingLoad();
    load = () => pending.promise;
    open();
    await after(200);

    pending.resolve('main.ts');
    await after(299);
    expect(text('[role="status"]')).toBe('Loading...');

    await after(1);
    expect(text('[role="status"]')).toBeNull();
    expect(text('.list')).toBe('main.ts');
  });

  it('marks the content busy while it loads', async () => {
    const pending = pendingLoad();
    load = () => pending.promise;
    open();
    const container = page().querySelector('.sidebar-resource')!;

    expect(container.getAttribute('aria-busy')).toBe('true');

    pending.resolve('main.ts');
    await after(0);
    expect(container.getAttribute('aria-busy')).toBe('false');
  });

  it('keeps the heading of the page while it loads', async () => {
    load = () => pendingLoad().promise;
    open();

    await after(200);

    expect(text('h3')).toBe('Hotspots');
  });

  describe('when loading fails', () => {
    beforeEach(async () => {
      load = async () => {
        throw new Error('offline');
      };
      open();
      await after(0);
    });

    it('shows an error instead of the content', () => {
      expect(text('[role="alert"] span')).toBe('Could not load the data.');
      expect(text('.list')).toBeNull();
    });

    it('loads the data again on retry', async () => {
      load = async () => 'main.ts';

      page().querySelector<HTMLButtonElement>('[role="alert"] button')!.click();
      await after(0);

      expect(text('[role="alert"]')).toBeNull();
      expect(text('.list')).toBe('main.ts');
    });

    it('offers the retry as a secondary action', () => {
      const retry = page().querySelector('[role="alert"] button')!;

      expect(retry.textContent!.trim()).toBe('Try again');
      expect(retry.classList).toContain('btn--secondary');
    });
  });
});
