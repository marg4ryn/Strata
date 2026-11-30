import { Component, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { OverlayContainer } from '@angular/cdk/overlay';

import { getTranslocoModule } from '@app/core/transloco';
import type { DropdownOption } from './dropdown.component';
import { DropdownComponent } from './dropdown.component';

const OPTIONS: DropdownOption<string>[] = [
  { value: 'a', label: 'Option A' },
  { value: 'b', label: 'Option B' },
];

@Component({
  imports: [DropdownComponent],
  template: `
    <app-dropdown
      [options]="options()"
      [value]="value()"
      (selectionChange)="selections.push($event)"
      (openedChange)="openedChanges.push($event)"
    />
  `,
})
class HostComponent {
  readonly options = signal<DropdownOption<string>[]>(OPTIONS);
  readonly value = signal('a');

  readonly selections: string[] = [];
  readonly openedChanges: boolean[] = [];
}

@Component({
  imports: [DropdownComponent],
  template: `<app-dropdown [options]="options" value="a" ariaLabelKey="common.close" />`,
})
class CustomLabelHostComponent {
  readonly options = OPTIONS;
}

describe('DropdownComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let overlay: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
    }).compileComponents();

    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    overlay = TestBed.inject(OverlayContainer).getContainerElement();
    await render();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  async function render(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function trigger(): HTMLButtonElement {
    return fixture.nativeElement.querySelector('.dropdown__trigger');
  }

  function listbox(): HTMLElement | null {
    return overlay.querySelector('[role="listbox"]');
  }

  function optionElements(): HTMLElement[] {
    return Array.from(overlay.querySelectorAll<HTMLElement>('.dropdown__option'));
  }

  async function openPanel(): Promise<void> {
    trigger().click();
    await render();
  }

  describe('trigger', () => {
    it('shows the label of the selected option', () => {
      expect(trigger().textContent).toContain('Option A');
    });

    it('falls back to the first option when the value matches none', async () => {
      host.value.set('missing');
      await render();

      expect(trigger().textContent).toContain('Option A');
    });

    it('translates the label of an option defined by a translation key', async () => {
      host.options.set([{ value: 'a', labelKey: 'common.confirm' }]);
      await render();

      expect(trigger().textContent).toContain('Confirm');
    });

    it('has a default accessible name', () => {
      expect(trigger().getAttribute('aria-label')).toBe('Select an option');
    });

    it('translates a custom accessible name', () => {
      const custom = TestBed.createComponent(CustomLabelHostComponent);
      custom.detectChanges();

      expect(
        custom.nativeElement.querySelector('.dropdown__trigger').getAttribute('aria-label'),
      ).toBe('Close');
    });

    it('announces that it controls a listbox', () => {
      expect(trigger().getAttribute('aria-haspopup')).toBe('listbox');
    });
  });

  describe('opening and closing', () => {
    it('starts closed', () => {
      expect(trigger().getAttribute('aria-expanded')).toBe('false');
      expect(listbox()).toBeNull();
    });

    it('opens the panel when the trigger is clicked', async () => {
      await openPanel();

      expect(trigger().getAttribute('aria-expanded')).toBe('true');
      expect(listbox()).not.toBeNull();
      expect(host.openedChanges).toEqual([true]);
    });

    it('moves focus to the selected option when the panel opens', async () => {
      host.value.set('b');
      await openPanel();

      expect(document.activeElement).toBe(optionElements()[1]);
    });

    it('closes the panel when the trigger is clicked again', async () => {
      await openPanel();
      trigger().click();
      await render();

      expect(trigger().getAttribute('aria-expanded')).toBe('false');
      expect(listbox()).toBeNull();
      expect(host.openedChanges).toEqual([true, false]);
    });

    it('closes the panel on a backdrop click and reports it exactly once', async () => {
      await openPanel();
      overlay.querySelector<HTMLElement>('.cdk-overlay-backdrop')!.click();
      await render();

      expect(listbox()).toBeNull();
      expect(host.openedChanges).toEqual([true, false]);
    });

    it.each(['Enter', ' '])('closes the panel on "%s" within the listbox', async (key) => {
      await openPanel();
      listbox()!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      await render();

      expect(listbox()).toBeNull();
    });

    it('returns focus to the trigger after closing', async () => {
      await openPanel();
      vi.useFakeTimers();

      overlay.querySelector<HTMLElement>('.cdk-overlay-backdrop')!.click();
      fixture.detectChanges();
      vi.runAllTimers();

      expect(document.activeElement).toBe(trigger());
    });
  });

  describe('options', () => {
    it('lists every option', async () => {
      await openPanel();

      expect(optionElements().map((option) => option.textContent?.trim())).toEqual([
        'Option A',
        'Option B',
      ]);
    });

    it('translates options defined by a translation key', async () => {
      host.options.set([...OPTIONS, { value: 'c', labelKey: 'common.cancel' }]);
      await openPanel();

      expect(optionElements()[2].textContent).toContain('Cancel');
    });

    it('marks the current value as selected', async () => {
      await openPanel();

      expect(optionElements().map((option) => option.getAttribute('aria-selected'))).toEqual([
        'true',
        'false',
      ]);
    });

    it('emits the clicked option and closes the panel', async () => {
      await openPanel();
      optionElements()[1].click();
      await render();

      expect(host.selections).toEqual(['b']);
      expect(listbox()).toBeNull();
      expect(host.openedChanges).toEqual([true, false]);
    });

    it('closes the panel without emitting when the selected option is clicked', async () => {
      await openPanel();
      optionElements()[0].click();
      await render();

      expect(host.selections).toEqual([]);
      expect(listbox()).toBeNull();
      expect(host.openedChanges).toEqual([true, false]);
    });
  });
});
