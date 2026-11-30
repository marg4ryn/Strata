import { Component, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { OverlayContainer } from '@angular/cdk/overlay';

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
  imports: [PanelTriggerComponent],
  providers: [PanelCoordinatorService],
  template: `
    @if (showFirst()) {
      <app-panel-trigger [facade]="first" label="First panel">
        <span trigger-icon class="icon">icon</span>
        <span trigger-badge class="badge">3</span>
        <div panel-content class="first-content">
          First content
          <button class="inside">Inside</button>
        </div>
      </app-panel-trigger>
    }
    <app-panel-trigger [facade]="second" label="Second panel">
      <div panel-content class="second-content">Second content</div>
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
      expect(trigger('First panel').classList).not.toContain('panel-trigger--active');

      await click(trigger('First panel'));

      expect(trigger('First panel').getAttribute('aria-expanded')).toBe('true');
      expect(trigger('First panel').classList).toContain('panel-trigger--active');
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

    it('returns focus to the trigger', async () => {
      await click(trigger('First panel'));

      expect(document.activeElement).toBe(trigger('First panel'));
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
