import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { LoadingSpinnerComponent } from './loading-spinner.component';

const SIZE_PROPERTY = '--loading-spinner-size';

/**
 * jsdom has no layout engine, so a real ResizeObserver never reports a meaningful size.
 * This fake captures the callback and lets each test emit resize notifications on demand.
 */
class FakeResizeObserver {
  static instances: FakeResizeObserver[] = [];

  readonly observe = vi.fn();
  readonly unobserve = vi.fn();
  readonly disconnect = vi.fn();

  constructor(private readonly callback: ResizeObserverCallback) {
    FakeResizeObserver.instances.push(this);
  }

  emit(entries: Partial<ResizeObserverEntry>[]): void {
    this.callback(entries as ResizeObserverEntry[], this as unknown as ResizeObserver);
  }

  resizeTo(width: number): void {
    this.emit([{ contentRect: { width } as DOMRectReadOnly }]);
  }
}

@Component({
  imports: [LoadingSpinnerComponent],
  template: `<div class="container"><app-loading-spinner /></div>`,
})
class HostComponent {}

function setup() {
  const fixture = TestBed.createComponent(HostComponent);
  fixture.detectChanges();

  const root: HTMLElement = fixture.nativeElement;

  return {
    fixture,
    spinner: root.querySelector<HTMLElement>('app-loading-spinner')!,
    container: root.querySelector<HTMLElement>('.container')!,
    observer: () => FakeResizeObserver.instances[0],
  };
}

describe('LoadingSpinnerComponent', () => {
  beforeEach(() => {
    FakeResizeObserver.instances = [];
    vi.stubGlobal('ResizeObserver', FakeResizeObserver);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders three rings', () => {
    const { spinner } = setup();

    expect(spinner.querySelectorAll('.loading-spinner__ring')).toHaveLength(3);
  });

  it('is hidden from assistive technology', () => {
    const { spinner } = setup();

    expect(spinner.getAttribute('aria-hidden')).toBe('true');
  });

  it('observes the size of its parent element', () => {
    const { container, observer } = setup();

    expect(observer().observe).toHaveBeenCalledWith(container);
  });

  it.each([
    [100, '50px'],
    [384, '192px'],
    [1000, '192px'],
  ])('sizes itself to half of a %ipx wide parent, capped at 192px', (width, expected) => {
    const { spinner, observer } = setup();

    observer().resizeTo(width);

    expect(spinner.style.getPropertyValue(SIZE_PROPERTY)).toBe(expected);
  });

  it('follows subsequent parent resizes', () => {
    const { spinner, observer } = setup();

    observer().resizeTo(100);
    observer().resizeTo(200);

    expect(spinner.style.getPropertyValue(SIZE_PROPERTY)).toBe('100px');
  });

  it('keeps its default size when a notification carries no entries', () => {
    const { spinner, observer } = setup();

    observer().emit([]);

    expect(spinner.style.getPropertyValue(SIZE_PROPERTY)).toBe('');
  });

  it('stops observing when destroyed', () => {
    const { fixture, observer } = setup();

    fixture.destroy();

    expect(observer().disconnect).toHaveBeenCalledOnce();
  });

  it('renders with its default size when ResizeObserver is unavailable', () => {
    vi.stubGlobal('ResizeObserver', undefined);

    const { fixture, spinner } = setup();

    expect(spinner.querySelector('.loading-spinner')).not.toBeNull();
    expect(spinner.style.getPropertyValue(SIZE_PROPERTY)).toBe('');
    expect(() => fixture.destroy()).not.toThrow();
  });

  it('does not observe anything when rendered without a parent element', () => {
    const fixture = TestBed.createComponent(LoadingSpinnerComponent);
    fixture.nativeElement.remove();

    fixture.detectChanges();

    expect(FakeResizeObserver.instances).toHaveLength(0);
  });
});
