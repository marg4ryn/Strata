import { Component, viewChild } from '@angular/core';
import type { ElementRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CdkPortal } from '@angular/cdk/portal';
import { Overlay, OverlayContainer } from '@angular/cdk/overlay';
import { FocusTrapFactory, InteractivityChecker } from '@angular/cdk/a11y';

import { PanelOverlayController } from './panel-overlay.controller';

/**
 * Overlay behavior (Escape, outside clicks, focus return) is tested through
 * PanelTriggerComponent. This spec covers the controller's own contract: attach() and
 * detach() are idempotent, attach() focuses the panel's first control, and detach() returns
 * focus to the trigger only when it was inside the panel.
 */
@Component({
  imports: [CdkPortal],
  template: `
    <button #trigger>Trigger</button>
    <ng-template cdkPortal>
      <p class="content">Content</p>
      <span class="anchor" tabindex="0"></span>
      <div cdkTrapFocus>
        <button class="first">First</button>
        <button class="last">Last</button>
      </div>
    </ng-template>
  `,
})
class HostComponent {
  readonly trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
  readonly portal = viewChild.required(CdkPortal);
}

describe('PanelOverlayController', () => {
  let controller: PanelOverlayController;
  let overlay: HTMLElement;
  let trigger: HTMLButtonElement;
  let host: HostComponent;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        // jsdom has no layout, so CDK would consider every element non-focusable.
        {
          provide: InteractivityChecker,
          useValue: {
            isFocusable: (element: HTMLElement) => element.tabIndex >= 0,
            isTabbable: (element: HTMLElement) => element.tabIndex >= 0,
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    host = fixture.componentInstance;

    overlay = TestBed.inject(OverlayContainer).getContainerElement();
    trigger = host.trigger().nativeElement;
    controller = new PanelOverlayController({
      overlay: TestBed.inject(Overlay),
      focusTrapFactory: TestBed.inject(FocusTrapFactory),
      portal: host.portal(),
      trigger: host.trigger(),
      facade: { showPanel: () => true, openPanel: vi.fn(), closePanel: vi.fn() },
    });
  });

  function panes(): number {
    return overlay.querySelectorAll('.cdk-overlay-pane').length;
  }

  it('opens a single panel even when attached twice', () => {
    controller.attach();
    controller.attach();

    expect(panes()).toBe(1);
    expect(overlay.querySelectorAll('.content')).toHaveLength(1);
  });

  it('can be reattached after being detached', () => {
    controller.attach();
    controller.detach();
    controller.attach();

    expect(panes()).toBe(1);
  });

  it('focuses the first control inside the focus trap, not an element before it', () => {
    controller.attach();

    expect(document.activeElement).toBe(overlay.querySelector('.first'));
  });

  it('returns focus to the trigger when focus was inside the panel', () => {
    controller.attach();
    controller.detach();

    expect(document.activeElement).toBe(trigger);
  });

  it('leaves focus where it is when it was outside the panel', () => {
    const outside = document.createElement('button');
    document.body.appendChild(outside);
    controller.attach();
    outside.focus();

    controller.detach();

    expect(document.activeElement).toBe(outside);
    outside.remove();
  });

  it('leaves focus untouched when detached without being attached', () => {
    const focus = vi.spyOn(trigger, 'focus');

    controller.detach();

    expect(focus).not.toHaveBeenCalled();
  });
  describe('on a narrow screen', () => {
    const closePanel = vi.fn();

    beforeEach(() => {
      closePanel.mockClear();
      controller = new PanelOverlayController({
        overlay: TestBed.inject(Overlay),
        focusTrapFactory: TestBed.inject(FocusTrapFactory),
        portal: host.portal(),
        trigger: host.trigger(),
        facade: { showPanel: () => true, openPanel: vi.fn(), closePanel },
        narrowScreen: () => true,
      });
    });

    afterEach(() => controller.detach());

    function backdrop(): HTMLElement | null {
      return overlay.querySelector('.cdk-overlay-backdrop');
    }

    it('dims the page behind the panel', () => {
      controller.attach();

      expect(backdrop()!.classList).toContain('cdk-overlay-dark-backdrop');
    });

    it('closes the panel on a click on the dimmed page', () => {
      controller.attach();

      backdrop()!.click();

      expect(closePanel).toHaveBeenCalled();
    });
  });

  it('does not dim the page on a wide screen', () => {
    controller.attach();

    expect(overlay.querySelector('.cdk-overlay-backdrop')).toBeNull();
    controller.detach();
  });
});
