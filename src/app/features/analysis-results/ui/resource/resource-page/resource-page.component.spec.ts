import { Component, resource, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';

import { getTranslocoModule } from '@app/core/transloco';
import { ResourcePageComponent } from './resource-page.component';

const DELAY = 200;
const MIN_DISPLAY = 300;

/** A load the test finishes when it wants to. */
interface PendingLoad {
  id: string;
  resolve: (value: string) => void;
  reject: (error: unknown) => void;
}

@Component({
  imports: [ResourcePageComponent],
  template: `
    <app-resource-page [data]="page">
      <ng-template #content let-value>Value: {{ value }}</ng-template>
    </app-resource-page>
  `,
})
class HostComponent {
  readonly id = signal('a');
  readonly loads: PendingLoad[] = [];
  readonly page = resource({
    params: () => this.id(),
    loader: ({ params }) =>
      new Promise<string>((resolve, reject) => this.loads.push({ id: params, resolve, reject })),
  });
}

/**
 * The page is tested with a real Angular resource. Only its loader is controlled by the test,
 * and the clock is fake, so the loader's delay and minimum display time can be checked.
 */
describe('ResourcePageComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });

    TestBed.configureTestingModule({ imports: [ResourcePageComponent, getTranslocoModule()] });
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await after(0);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  /** Lets the given time pass, with pending promises and effects settled. */
  async function after(ms: number): Promise<void> {
    await vi.advanceTimersByTimeAsync(ms);
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();
  }

  function latestLoad(): PendingLoad {
    return host.loads.at(-1)!;
  }

  /** What the page shows: the content, the loader, the not-found page, the error or nothing. */
  function shown(): string {
    const element: HTMLElement = fixture.nativeElement;
    const text = (selector: string) =>
      element.querySelector(selector)!.textContent!.replace(/\s+/g, ' ').trim();

    if (element.querySelector('app-analysis-loading')) return `loading: ${text('p')}`;
    if (element.querySelector('app-analysis-not-found')) return `not found: ${text('p')}`;
    if (element.querySelector('app-analysis-error')) return `error: ${text('h2')}: ${text('p')}`;
    return element.textContent!.trim();
  }

  it('shows the content with the loaded value', async () => {
    latestLoad().resolve('summary');
    await after(0);

    expect(shown()).toBe('Value: summary');
  });

  it('shows nothing while loading takes less than the delay', async () => {
    await after(DELAY - 1);
    expect(shown()).toBe('');

    latestLoad().resolve('summary');
    await after(0);

    expect(shown()).toBe('Value: summary');
  });

  it('shows the loader when loading takes the delay', async () => {
    await after(DELAY);

    expect(shown()).toBe('loading: Loading…');
  });

  it('keeps the loader for its minimum display time, so it does not flicker', async () => {
    await after(DELAY + 10);

    latestLoad().resolve('summary');
    await after(MIN_DISPLAY - 11);
    expect(shown()).toBe('loading: Loading…');

    await after(1);
    expect(shown()).toBe('Value: summary');
  });

  it('counts the minimum display time from when the loader appeared, across loads', async () => {
    await after(DELAY + 50);

    latestLoad().resolve('summary of a');
    await after(0);
    host.id.set('b');
    await after(DELAY);
    latestLoad().resolve('summary of b');

    await after(MIN_DISPLAY - 50 - DELAY - 1);
    expect(shown()).toBe('loading: Loading…');

    await after(1);
    expect(shown()).toBe('Value: summary of b');
  });

  it('shows the loader again for a later load', async () => {
    latestLoad().resolve('summary of a');
    await after(0);

    host.id.set('b');
    await after(DELAY);

    expect(shown()).toBe('loading: Loading…');
  });

  it('shows the not-found page when the analysis does not exist', async () => {
    latestLoad().reject(new HttpErrorResponse({ status: 404 }));
    await after(0);

    expect(shown()).toBe('not found: The analysis you are looking for does not exist.');
  });

  it('shows the error with its message for other failures', async () => {
    latestLoad().reject(new Error('Server unavailable'));
    await after(0);

    expect(shown()).toBe('error: Could not load the analysis: Server unavailable');
  });

  describe('after a failure', () => {
    function retryButton(): HTMLButtonElement | null {
      return fixture.nativeElement.querySelector('app-analysis-error button');
    }

    beforeEach(async () => {
      latestLoad().reject(new Error('Server unavailable'));
      await after(0);
    });

    it('offers to try again', () => {
      expect(retryButton()!.textContent!.trim()).toBe('Try again');
    });

    it('loads again, with the loader shown at once, when asked to try again', async () => {
      retryButton()!.click();
      await after(0);

      expect(host.loads).toHaveLength(2);
      expect(shown()).toBe('loading: Loading…');
    });

    it('keeps the loader of a retry for its minimum display time, then shows the content', async () => {
      retryButton()!.click();
      await after(0);

      latestLoad().resolve('summary');
      await after(MIN_DISPLAY - 1);
      expect(shown()).toBe('loading: Loading…');

      await after(1);
      expect(shown()).toBe('Value: summary');
    });

    it('shows the error again when the retry fails too', async () => {
      retryButton()!.click();
      await after(0);

      latestLoad().reject(new Error('Still unavailable'));
      await after(MIN_DISPLAY);

      expect(shown()).toBe('error: Could not load the analysis: Still unavailable');
    });
  });

  it('does not offer to try again when the analysis does not exist', async () => {
    latestLoad().reject(new HttpErrorResponse({ status: 404 }));
    await after(0);

    expect(fixture.nativeElement.querySelector('button')).toBeNull();
  });
});
