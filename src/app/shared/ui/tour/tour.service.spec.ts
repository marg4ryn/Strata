import { DestroyRef, EnvironmentInjector, createEnvironmentInjector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { InteractivityChecker } from '@angular/cdk/a11y';
import { OverlayContainer } from '@angular/cdk/overlay';

import { getTranslocoModule } from '@app/core/transloco';
import { TourService } from './tour.service';
import type { TourResult, TourStep } from './tour.service';

describe('TourService', () => {
  let service: TourService;
  let overlay: HTMLElement;
  let caller: EnvironmentInjector;
  let targets: HTMLElement[];

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
      providers: [
        // jsdom has no layout, so CDK would consider every element non-focusable.
        {
          provide: InteractivityChecker,
          useValue: { isFocusable: () => true, isTabbable: () => true },
        },
      ],
    });

    service = TestBed.inject(TourService);
    overlay = TestBed.inject(OverlayContainer).getContainerElement();
    caller = createEnvironmentInjector([], TestBed.inject(EnvironmentInjector));

    targets = [0, 1, 2].map((index) => {
      const target = document.createElement('div');
      target.getBoundingClientRect = () => new DOMRect(100 * index, 50, 80, 40);
      document.body.append(target);
      return target;
    });
  });

  afterEach(() => {
    if (!caller.destroyed) caller.destroy();
    targets.forEach((target) => target.remove());
  });

  /** Three steps; the keys are real ones, so the texts can be told apart. */
  function start(count = 3): Promise<TourResult> {
    const keys = ['tour.skip', 'tour.back', 'tour.next'];
    const steps: TourStep[] = targets.slice(0, count).map((target, index) => ({
      target,
      titleKey: keys[index],
      textKey: 'confirmations.default',
      placement: 'right',
    }));
    return service.start(steps, caller.get(DestroyRef));
  }

  function dialog(): HTMLElement | null {
    return overlay.querySelector('[role="dialog"]');
  }

  function title(): string | undefined {
    return dialog()?.querySelector('h2')?.textContent?.trim();
  }

  function counter(): string | undefined {
    return dialog()?.querySelector('.tour-step__counter')?.textContent?.trim();
  }

  function button(label: string): HTMLButtonElement | undefined {
    return Array.from(dialog()!.querySelectorAll('button')).find(
      (candidate) => candidate.textContent?.trim() === label,
    );
  }

  function spotlight(): HTMLElement | null {
    return overlay.querySelector('.tour-spotlight');
  }

  function pressKey(key: string): void {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
  }

  it('shows the first step with its number, title and text', () => {
    void start();

    expect(counter()).toBe('Step 1 of 3');
    expect(title()).toBe('Skip');
    expect(dialog()!.textContent).toContain('This operation cannot be undone. Are you sure?');
  });

  it('names the dialog by its title and describes it by its text', () => {
    void start();

    const labelledBy = dialog()!.getAttribute('aria-labelledby')!;
    const describedBy = dialog()!.getAttribute('aria-describedby')!;
    expect(document.getElementById(labelledBy)!.textContent!.trim()).toBe('Skip');
    expect(document.getElementById(describedBy)!.textContent).toContain('cannot be undone');
  });

  it('lights the element of the step, with a little room around it', () => {
    void start();
    button('Next')!.click();

    expect(spotlight()!.style).toMatchObject({
      top: '46px',
      left: '96px',
      width: '88px',
      height: '48px',
    });
  });

  it('keeps the light and its outline inside the window for an element at its edges', () => {
    targets[0].getBoundingClientRect = () =>
      new DOMRect(0, 0, window.innerWidth, window.innerHeight);
    void start();

    expect(spotlight()!.style).toMatchObject({
      top: '2px',
      left: '2px',
      width: `${window.innerWidth - 4}px`,
      height: `${window.innerHeight - 4}px`,
    });
  });

  it('moves to the next step and its element', () => {
    void start();

    button('Next')!.click();

    expect(counter()).toBe('Step 2 of 3');
    expect(title()).toBe('Back');
    expect(spotlight()!.style.left).toBe('96px');
  });

  it('goes back to the step before', () => {
    void start();
    button('Next')!.click();

    button('Back')!.click();

    expect(counter()).toBe('Step 1 of 3');
  });

  it('offers no way back on the first step and no skipping on the last', () => {
    void start();
    expect(button('Back')).toBeUndefined();
    expect(button('Skip')).toBeDefined();

    button('Next')!.click();
    button('Next')!.click();

    expect(button('Back')).toBeDefined();
    expect(button('Skip')).toBeUndefined();
    expect(button('Done')).toBeDefined();
  });

  it('puts the focus on the main button of every step', () => {
    void start();
    expect(document.activeElement).toBe(button('Next'));

    button('Next')!.click();
    button('Back')!.click();

    expect(document.activeElement).toBe(button('Next'));
  });

  it('ends as finished after the last step and removes the dialog and the spotlight', async () => {
    const result = start(2);
    button('Next')!.click();

    button('Done')!.click();

    expect(await result).toBe('finished');
    expect(dialog()).toBeNull();
    expect(spotlight()).toBeNull();
  });

  it('ends as skipped with the Skip button', async () => {
    const result = start();

    button('Skip')!.click();

    expect(await result).toBe('skipped');
    expect(dialog()).toBeNull();
  });

  it('ends as skipped with Escape', async () => {
    const result = start();

    pressKey('Escape');

    expect(await result).toBe('skipped');
  });

  it('moves through the steps with the arrow keys', () => {
    void start();

    pressKey('ArrowRight');
    pressKey('ArrowRight');
    expect(counter()).toBe('Step 3 of 3');

    pressKey('ArrowLeft');
    expect(counter()).toBe('Step 2 of 3');
  });

  it('stays on the first step with the left arrow', () => {
    void start();

    pressKey('ArrowLeft');

    expect(counter()).toBe('Step 1 of 3');
  });

  it('ignores other keys', () => {
    void start();

    pressKey('Enter');
    pressKey('a');

    expect(dialog()).not.toBeNull();
    expect(counter()).toBe('Step 1 of 3');
  });

  it('stays open when the dimmed screen is clicked', () => {
    void start();

    overlay.querySelector<HTMLElement>('.tour-backdrop')!.click();

    expect(dialog()).not.toBeNull();
  });

  it('ends as closed when its page goes away', async () => {
    const result = start();

    caller.destroy();

    expect(await result).toBe('closed');
    expect(dialog()).toBeNull();
    expect(spotlight()).toBeNull();
  });

  it('gives the focus back to where it was', async () => {
    const before = document.createElement('button');
    document.body.append(before);
    before.focus();
    const result = start();

    button('Skip')!.click();
    await result;

    expect(document.activeElement).toBe(before);
    before.remove();
  });

  it('ends at once when there are no steps', async () => {
    expect(await service.start([], caller.get(DestroyRef))).toBe('finished');
    expect(dialog()).toBeNull();
  });
});
