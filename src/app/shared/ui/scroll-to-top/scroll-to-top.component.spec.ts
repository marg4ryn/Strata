import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import { getTranslocoModule } from '@app/core/transloco';
import { ScrollToTopComponent } from './scroll-to-top.component';

describe('ScrollToTopComponent', () => {
  let fixture: ComponentFixture<ScrollToTopComponent>;
  let scrollTo: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    scrollTo = vi.fn();
    vi.stubGlobal('scrollTo', scrollTo);
    TestBed.configureTestingModule({ imports: [getTranslocoModule()] });
    fixture = TestBed.createComponent(ScrollToTopComponent);
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function button(): HTMLButtonElement {
    return (fixture.nativeElement as HTMLElement).querySelector('button')!;
  }

  function prefersReducedMotion(reduce: boolean): void {
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query: string) => ({
        matches: reduce && query === '(prefers-reduced-motion: reduce)',
      })),
    );
  }

  it('has a translated label', () => {
    expect(button().textContent!.trim()).toBe('Back to top');
  });

  it('smoothly scrolls the window to the top', () => {
    prefersReducedMotion(false);

    button().click();

    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
  });

  it('jumps to the top without animation when the user prefers reduced motion', () => {
    prefersReducedMotion(true);

    button().click();

    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'auto' });
  });

  it('tells the page that it scrolled, so the page can move focus', () => {
    prefersReducedMotion(false);
    const scrolled = vi.fn();
    fixture.componentInstance.scrolled.subscribe(scrolled);

    button().click();

    expect(scrolled).toHaveBeenCalledOnce();
  });
});
