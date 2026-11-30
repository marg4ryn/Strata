import { DestroyRef, EnvironmentInjector, createEnvironmentInjector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { InteractivityChecker } from '@angular/cdk/a11y';
import { OverlayContainer } from '@angular/cdk/overlay';

import { getTranslocoModule } from '@app/core/transloco';
import { ConfirmOperationService } from './confirm-operation.service';
import type { ModalType } from './confirm-operation.service';

describe('ConfirmOperationService', () => {
  let service: ConfirmOperationService;
  let overlay: HTMLElement;
  let caller: EnvironmentInjector;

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

    service = TestBed.inject(ConfirmOperationService);
    overlay = TestBed.inject(OverlayContainer).getContainerElement();
    caller = createEnvironmentInjector([], TestBed.inject(EnvironmentInjector));
  });

  afterEach(() => {
    if (!caller.destroyed) caller.destroy();
  });

  function confirm(
    labelKey?: string,
    type?: ModalType,
    params?: Record<string, string>,
  ): Promise<boolean> {
    return service.confirm(caller.get(DestroyRef), labelKey, type, params);
  }

  function dialog(): HTMLElement | null {
    return overlay.querySelector('[role="dialog"]');
  }

  function dialogButton(label: 'Cancel' | 'Confirm'): HTMLButtonElement {
    const buttons = Array.from(dialog()!.querySelectorAll('button'));
    return buttons.find((button) => button.textContent?.trim() === label)!;
  }

  function pressKey(key: string): void {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
  }

  describe('dialog content', () => {
    it('asks the default question', () => {
      void confirm();

      expect(dialog()!.textContent).toContain('This operation cannot be undone. Are you sure?');
    });

    it('asks a custom question with interpolated params', () => {
      void confirm('confirmations.loadAnalysis', 'confirm', { repoName: 'strata' });

      expect(dialog()!.textContent).toContain('Load the strata analysis?');
    });

    it('presents a danger confirmation by default', () => {
      void confirm();

      expect(dialogButton('Confirm').classList).toContain('btn--danger');
    });

    it('presents a regular confirmation for the "confirm" type', () => {
      void confirm(undefined, 'confirm');

      expect(dialogButton('Confirm').classList).toContain('btn--primary');
    });
  });

  describe('result', () => {
    it('resolves true and closes the dialog when the user confirms', async () => {
      const result = confirm();

      dialogButton('Confirm').click();

      await expect(result).resolves.toBe(true);
      expect(dialog()).toBeNull();
    });

    it('resolves false and closes the dialog when the user cancels', async () => {
      const result = confirm();

      dialogButton('Cancel').click();

      await expect(result).resolves.toBe(false);
      expect(dialog()).toBeNull();
    });

    it('resolves false when the user clicks the backdrop', async () => {
      const result = confirm();

      overlay.querySelector<HTMLElement>('.cdk-overlay-backdrop')!.click();

      await expect(result).resolves.toBe(false);
      expect(dialog()).toBeNull();
    });

    it('resolves false when the user presses Escape', async () => {
      const result = confirm();

      pressKey('Escape');

      await expect(result).resolves.toBe(false);
      expect(dialog()).toBeNull();
    });

    it('ignores keys other than Escape', () => {
      void confirm();

      pressKey('Enter');

      expect(dialog()).not.toBeNull();
    });

    it('resolves false and closes the dialog when the caller is destroyed', async () => {
      const result = confirm();

      caller.destroy();

      await expect(result).resolves.toBe(false);
      expect(dialog()).toBeNull();
    });
  });

  it('returns focus to the previously focused element once closed', async () => {
    const opener = document.createElement('button');
    document.body.appendChild(opener);
    opener.focus();

    const result = confirm();
    dialogButton('Cancel').click();
    await result;

    expect(document.activeElement).toBe(opener);
    opener.remove();
  });
});
