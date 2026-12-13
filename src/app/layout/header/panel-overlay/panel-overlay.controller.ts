import type { ElementRef } from '@angular/core';
import type { CdkPortal } from '@angular/cdk/portal';
import type { Overlay, OverlayRef } from '@angular/cdk/overlay';
import type { FocusTrapFactory } from '@angular/cdk/a11y';

import type { PanelFacade } from '../panel-coordinator/panel-coordinator.service';

export interface PanelOverlayConfig {
  overlay: Overlay;
  focusTrapFactory: FocusTrapFactory;
  portal: CdkPortal;
  trigger: ElementRef<HTMLElement>;
  facade: PanelFacade;
  /** Whether the panel opens as a side panel over a dimmed page, on a narrow screen. */
  narrowScreen?: () => boolean;
}

export class PanelOverlayController {
  private overlayRef: OverlayRef | null = null;

  constructor(private readonly config: PanelOverlayConfig) {}

  attach(): void {
    if (this.overlayRef) return;

    const { overlay, portal, facade } = this.config;
    const narrow = this.config.narrowScreen?.() ?? false;

    this.overlayRef = overlay.create({
      positionStrategy: overlay.position().global().top('0').right('0'),
      // On a narrow screen the panel covers the page, so scrolling it by chance must not close it.
      scrollStrategy: narrow ? overlay.scrollStrategies.block() : overlay.scrollStrategies.close(),
      hasBackdrop: narrow,
      backdropClass: 'cdk-overlay-dark-backdrop',
    });

    this.overlayRef.attach(portal);
    this.focusInitialElement(this.overlayRef.overlayElement);

    this.overlayRef.detachments().subscribe(() => facade.closePanel());

    this.overlayRef.backdropClick().subscribe(() => facade.closePanel());

    this.overlayRef.outsidePointerEvents().subscribe((event) => this.handleOutsideClick(event));

    this.overlayRef.keydownEvents().subscribe((event) => {
      if (event.key === 'Escape') facade.closePanel();
    });
  }

  detach(): void {
    if (!this.overlayRef) return;

    const focusWasInside = this.overlayRef.overlayElement.contains(document.activeElement);

    this.overlayRef.dispose();
    this.overlayRef = null;

    if (focusWasInside) this.config.trigger.nativeElement.focus();
  }

  // The panel content is projected, so it is created once with the header and a focus trap
  // inside it cannot capture focus on each opening.
  private focusInitialElement(panel: HTMLElement): void {
    // Start inside the panel's own focus trap so its anchors are not picked as the first element.
    const root = panel.querySelector<HTMLElement>('[cdkTrapFocus]') ?? panel;
    const focusTrap = this.config.focusTrapFactory.create(root, true);
    focusTrap.focusInitialElement();
    focusTrap.destroy();
  }

  private handleOutsideClick(event: Event): void {
    const target = event.target as HTMLElement;
    const trigger = this.config.trigger.nativeElement;

    const clickedInsideTrigger = trigger.contains(target);
    const clickedInsideOverlay = target.closest('.cdk-overlay-container') !== null;

    if (clickedInsideTrigger || clickedInsideOverlay) return;

    this.config.facade.closePanel();
  }
}
