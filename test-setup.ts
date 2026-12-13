import { beforeAll } from 'vitest';
import { ngMocks } from 'ng-mocks';
import ResizeObserverPolyfill from 'resize-observer-polyfill';
import 'vitest-canvas-mock';

globalThis.ResizeObserver = ResizeObserverPolyfill as unknown as typeof ResizeObserver;

// jsdom has no layout: scrolling does nothing, and no media query matches.
Element.prototype.scrollIntoView ??= function scrollIntoView() {};
window.matchMedia ??= (query: string) =>
  ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }) as MediaQueryList;

ngMocks.autoSpy('vitest');

beforeAll(() => {
  ngMocks.faster();
});
