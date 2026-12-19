import type { ComponentRef, DestroyRef } from '@angular/core';
import { DOCUMENT, Service, inject } from '@angular/core';
import { ComponentPortal } from '@angular/cdk/portal';
import { Overlay } from '@angular/cdk/overlay';
import type { ConnectedPosition, PositionStrategy } from '@angular/cdk/overlay';

import { TourStepComponent } from '../tour-step/tour-step.component';

/**
 * Where the window of a step stands against the element it shows. inside-top-right puts it in
 * the element's top right corner, for a large element that has no room beside it.
 */
export type TourPlacement = 'right' | 'below' | 'inside-top-right';

export interface TourStep {
  /** The element the step shows; it is lit while the rest of the screen is dimmed. */
  target: HTMLElement;
  titleKey: string;
  textKey: string;
  placement: TourPlacement;
}

/** finished: the last step was done. skipped: the user left the tour. closed: its page went away. */
export type TourResult = 'finished' | 'skipped' | 'closed';

/** The space between the window of a step and its element, in pixels. */
const GAP = 12;
/** How far the light reaches past the element, in pixels. */
const SPOTLIGHT_PADDING = 4;
/** The width of the outline around the light, which must stay inside the window; see styles.scss. */
const SPOTLIGHT_OUTLINE = 2;

const POSITIONS: Record<TourPlacement, ConnectedPosition[]> = {
  right: [
    { originX: 'end', originY: 'top', overlayX: 'start', overlayY: 'top', offsetX: GAP },
    { originX: 'end', originY: 'bottom', overlayX: 'start', overlayY: 'bottom', offsetX: GAP },
    { originX: 'center', originY: 'center', overlayX: 'center', overlayY: 'center' },
  ],
  below: [
    { originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top', offsetY: GAP },
    { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: GAP },
    { originX: 'center', originY: 'center', overlayX: 'center', overlayY: 'center' },
  ],
  'inside-top-right': [
    {
      originX: 'end',
      originY: 'top',
      overlayX: 'end',
      overlayY: 'top',
      offsetX: GAP,
      offsetY: GAP,
    },
  ],
};

/**
 * Shows a short tour of a screen: one window after another, each beside the element it is
 * about, which stays lit while the rest of the screen is dimmed and cannot be clicked.
 */
@Service()
export class TourService {
  private readonly overlay = inject(Overlay);
  private readonly document = inject(DOCUMENT);

  /** Resolves when the tour ends; the focus then goes back where it was. */
  start(steps: TourStep[], destroyRef: DestroyRef): Promise<TourResult> {
    if (steps.length === 0) return Promise.resolve('finished');

    const view = this.document.defaultView!;
    const previouslyFocused = this.document.activeElement as HTMLElement | null;

    return new Promise((resolve) => {
      let current = 0;
      let ended = false;

      const overlayRef = this.overlay.create({
        positionStrategy: this.positionFor(steps[0]),
        scrollStrategy: this.overlay.scrollStrategies.reposition(),
        // A clear backdrop: the spotlight under it dims the screen, the backdrop stops the clicks.
        hasBackdrop: true,
        backdropClass: 'tour-backdrop',
        panelClass: 'tour-panel',
      });

      // Under the backdrop, which is put right before the overlay's host when it is attached.
      const spotlight = this.document.createElement('div');
      spotlight.className = 'tour-spotlight';
      spotlight.setAttribute('aria-hidden', 'true');
      overlayRef.hostElement.before(spotlight);

      const componentRef = overlayRef.attach(new ComponentPortal(TourStepComponent));

      const placeSpotlight = (): void => {
        const rect = steps[current].target.getBoundingClientRect();
        // An element at the edge of the window gets no room on that side, so its outline stays in view.
        const top = Math.max(rect.top - SPOTLIGHT_PADDING, SPOTLIGHT_OUTLINE);
        const left = Math.max(rect.left - SPOTLIGHT_PADDING, SPOTLIGHT_OUTLINE);
        const bottom = Math.min(
          rect.bottom + SPOTLIGHT_PADDING,
          view.innerHeight - SPOTLIGHT_OUTLINE,
        );
        const right = Math.min(rect.right + SPOTLIGHT_PADDING, view.innerWidth - SPOTLIGHT_OUTLINE);
        Object.assign(spotlight.style, {
          top: `${top}px`,
          left: `${left}px`,
          width: `${Math.max(right - left, 0)}px`,
          height: `${Math.max(bottom - top, 0)}px`,
        });
      };

      const relayout = (): void => {
        placeSpotlight();
        overlayRef.updatePosition();
      };
      const resizeObserver = new ResizeObserver(relayout);

      const show = (index: number): void => {
        current = index;
        const step = steps[index];
        this.setInputs(componentRef, step, index, steps.length);
        overlayRef.updatePositionStrategy(this.positionFor(step));
        resizeObserver.disconnect();
        resizeObserver.observe(step.target);
        relayout();
        componentRef.instance.focusMainButton();
      };

      const end = (result: TourResult): void => {
        if (ended) return;
        ended = true;
        resizeObserver.disconnect();
        view.removeEventListener('resize', relayout);
        view.removeEventListener('scroll', relayout, true);
        overlayRef.dispose();
        spotlight.remove();
        previouslyFocused?.focus();
        resolve(result);
      };

      const next = (): void => (current < steps.length - 1 ? show(current + 1) : end('finished'));
      const back = (): void => {
        if (current > 0) show(current - 1);
      };

      const subscriptions = [
        componentRef.instance.nextStep.subscribe(next),
        componentRef.instance.previousStep.subscribe(back),
        componentRef.instance.skipTour.subscribe(() => end('skipped')),
      ];
      overlayRef.detachments().subscribe(() => subscriptions.forEach((s) => s.unsubscribe()));

      overlayRef.keydownEvents().subscribe((event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          end('skipped');
        } else if (event.key === 'ArrowRight') {
          event.preventDefault();
          next();
        } else if (event.key === 'ArrowLeft') {
          event.preventDefault();
          back();
        }
      });

      view.addEventListener('resize', relayout);
      view.addEventListener('scroll', relayout, true);
      destroyRef.onDestroy(() => end('closed'));

      show(0);
    });
  }

  private setInputs(
    componentRef: ComponentRef<TourStepComponent>,
    step: TourStep,
    index: number,
    count: number,
  ): void {
    componentRef.setInput('titleKey', step.titleKey);
    componentRef.setInput('textKey', step.textKey);
    componentRef.setInput('index', index);
    componentRef.setInput('count', count);
    componentRef.changeDetectorRef.detectChanges();
  }

  private positionFor(step: TourStep): PositionStrategy {
    return this.overlay
      .position()
      .flexibleConnectedTo(step.target)
      .withPositions(POSITIONS[step.placement])
      .withFlexibleDimensions(false)
      .withPush(true)
      .withViewportMargin(16);
  }
}
