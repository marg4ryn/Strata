import { Component, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { OverlayContainer } from '@angular/cdk/overlay';
import { A11yModule, InteractivityChecker } from '@angular/cdk/a11y';
import { Router, provideRouter } from '@angular/router';

import { PanelCoordinatorService } from '../panel-coordinator/panel-coordinator.service';
import type { PanelFacade } from '../panel-coordinator/panel-coordinator.service';
import { PanelTriggerComponent } from './panel-trigger.component';

function createFacade() {
  const showPanel = signal(false);
  return {
    showPanel,
    openPanel: vi.fn(() => showPanel.set(true)),
    closePanel: vi.fn(() => showPanel.set(false)),
  } satisfies PanelFacade;
}

@Component({
  imports: [PanelTriggerComponent, A11yModule],
  providers: [PanelCoordinatorService],
  template: `
    @if (showFirst()) {
      <app-panel-trigger [facade]="first" label="First panel">
        <span trigger-icon class="icon">icon</span>
        <span trigger-badge class="badge">3</span>
        <div panel-content class="first-content" cdkTrapFocus [cdkTrapFocusAutoCapture]="true">
          First content
          <button class="inside">Inside</button>
          <button class="last">Last</button>
        </div>
      </app-panel-trigger>
    }
    <app-panel-trigger [facade]="second" label="Second panel">
      <!-- No cdkTrapFocus: focus falls back to the first control in the whole panel. -->
      <div panel-content class="second-content">
        Second content
        <button class="inside">Inside</button>
      </div>
    </app-panel-trigger>
    <button class="outside">Outside</button>
  `,
})
class HostComponent {
  readonly first = createFacade();
  readonly second = createFacade();
  readonly showFirst = signal(true);
}

describe('PanelTriggerComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let overlay: HTMLElement;

  beforeEach(async () => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', children: [] }]),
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

    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    overlay = TestBed.inject(OverlayContainer).getContainerElement();
    await render();
  });

  async function render(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function trigger(label: 'First panel' | 'Second panel'): HTMLButtonElement {
    return fixture.nativeElement.querySelector(`button[aria-label="${label}"]`);
  }

  function panel(name: 'first' | 'second'): HTMLElement | null {
    return overlay.querySelector(`.${name}-content`);
  }

  async function click(target: HTMLElement): Promise<void> {
    // CDK detects outside clicks from a pointerdown followed by a click.
    target.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    // Browsers focus a clicked button; jsdom does not.
    target.focus();
    target.click();
    await render();
  }

  describe('trigger button', () => {
    it('uses the label as its accessible name and tooltip', () => {
      expect(trigger('First panel').title).toBe('First panel');
    });

    it('projects the icon and the badge', () => {
      expect(trigger('First panel').querySelector('.icon')).not.toBeNull();
      expect(trigger('First panel').querySelector('.badge')!.textContent).toBe('3');
    });

    it('reflects the panel state', async () => {
      expect(trigger('First panel').getAttribute('aria-expanded')).toBe('false');
      expect(trigger('First panel').classList).not.toContain('nav-link--active');

      await click(trigger('First panel'));

      expect(trigger('First panel').getAttribute('aria-expanded')).toBe('true');
      expect(trigger('First panel').classList).toContain('nav-link--active');
    });
  });

  describe('opening', () => {
    it('keeps the panel closed initially', () => {
      expect(panel('first')).toBeNull();
    });

    it('opens the panel when the trigger is clicked', async () => {
      await click(trigger('First panel'));

      expect(host.first.openPanel).toHaveBeenCalledOnce();
      expect(panel('first')!.textContent).toContain('First content');
    });

    it('moves focus to the first control in the panel each time it opens', async () => {
      await click(trigger('First panel'));
      expect(document.activeElement).toBe(panel('first')!.querySelector('.inside'));

      await click(trigger('First panel'));
      await click(trigger('First panel'));

      expect(document.activeElement).toBe(panel('first')!.querySelector('.inside'));
    });

    it('scrolls the page to the top when opening', async () => {
      await click(trigger('First panel'));

      expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'auto' });
    });

    it('opens the panel when the facade opens it', async () => {
      host.first.openPanel();
      await render();

      expect(panel('first')).not.toBeNull();
    });

    it('closes other panels when one is opened', async () => {
      await click(trigger('First panel'));
      await click(trigger('Second panel'));

      expect(panel('first')).toBeNull();
      expect(panel('second')).not.toBeNull();
    });

    it('closes other panels when one is opened by its facade', async () => {
      await click(trigger('First panel'));

      host.second.openPanel();
      await render();

      expect(panel('first')).toBeNull();
      expect(panel('second')).not.toBeNull();
    });

    // Both directions, because the closing panel's effect may run before or after the opening one's.
    it('keeps focus in the new panel when switching to a later panel', async () => {
      await click(trigger('First panel'));
      await click(trigger('Second panel'));

      expect(document.activeElement).toBe(panel('second')!.querySelector('.inside'));
    });

    it('keeps focus in the new panel when switching to an earlier panel', async () => {
      await click(trigger('Second panel'));
      await click(trigger('First panel'));

      expect(document.activeElement).toBe(panel('first')!.querySelector('.inside'));
    });
  });

  describe('closing', () => {
    beforeEach(async () => {
      await click(trigger('First panel'));
    });

    it('closes the panel when the trigger is clicked again', async () => {
      await click(trigger('First panel'));

      expect(panel('first')).toBeNull();
      expect(trigger('First panel').getAttribute('aria-expanded')).toBe('false');
    });

    it('returns focus to the trigger when closed from inside the panel', async () => {
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await render();

      expect(document.activeElement).toBe(trigger('First panel'));
    });

    it('leaves focus where the user clicked outside the panel', async () => {
      const outside = fixture.nativeElement.querySelector('.outside');

      await click(outside);

      expect(document.activeElement).toBe(outside);
    });

    it('closes the panel when the facade closes it', async () => {
      host.first.closePanel();
      await render();

      expect(panel('first')).toBeNull();
    });

    it('closes the panel on Escape', async () => {
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await render();

      expect(panel('first')).toBeNull();
    });

    it('ignores other keys', async () => {
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      await render();

      expect(panel('first')).not.toBeNull();
    });

    it('closes the panel on a click outside of it', async () => {
      await click(fixture.nativeElement.querySelector('.outside'));

      expect(panel('first')).toBeNull();
    });

    it('stays open on a click inside the panel', async () => {
      await click(panel('first')!.querySelector<HTMLElement>('.inside')!);

      expect(panel('first')).not.toBeNull();
    });

    it('closes the panel when the user goes to another page', async () => {
      await TestBed.inject(Router).navigateByUrl('/other-page');
      await render();

      expect(panel('first')).toBeNull();
      expect(trigger('First panel').getAttribute('aria-expanded')).toBe('false');
    });

    it('leaves closed panels alone when the user goes to another page', async () => {
      // Opening the first panel has already closed the second one.
      host.second.closePanel.mockClear();

      await TestBed.inject(Router).navigateByUrl('/other-page');
      await render();

      expect(host.second.closePanel).not.toHaveBeenCalled();
    });
  });

  describe('when destroyed', () => {
    it('closes its open panel', async () => {
      await click(trigger('First panel'));

      host.showFirst.set(false);
      await render();

      expect(panel('first')).toBeNull();
    });

    it('stops reacting to its facade', async () => {
      host.showFirst.set(false);
      await render();

      host.first.openPanel();
      await render();

      expect(overlay.querySelector('.cdk-overlay-pane')).toBeNull();
    });

    it('is no longer closed when another panel opens', async () => {
      host.showFirst.set(false);
      await render();
      host.first.closePanel.mockClear();

      await click(trigger('Second panel'));

      expect(host.first.closePanel).not.toHaveBeenCalled();
    });
  });
});
