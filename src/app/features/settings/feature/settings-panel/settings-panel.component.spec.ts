import { signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { InteractivityChecker } from '@angular/cdk/a11y';
import { MockService } from 'ng-mocks';

import { getTranslocoModule } from '@app/core/transloco';
import { ContextLogger, LoggerService } from '@app/core/logger';
import { LanguageFacade } from '@app/core/language';
import type { LangPreference } from '@app/core/language';
import { SettingsFacade } from '../../settings.facade';
import { SettingsPanelComponent } from './settings-panel.component';

describe('SettingsPanelComponent', () => {
  let fixture: ComponentFixture<SettingsPanelComponent>;
  let settings: SettingsFacade;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
      providers: [
        {
          provide: LanguageFacade,
          useValue: { langPreference: signal<LangPreference>('en'), setPreference: vi.fn() },
        },
        {
          provide: LoggerService,
          useValue: MockService(LoggerService, { withContext: () => MockService(ContextLogger) }),
        },
        // jsdom has no layout, so CDK would consider every element non-focusable.
        // tabIndex is computed correctly by jsdom (0 for buttons, -1 for plain elements).
        {
          provide: InteractivityChecker,
          useValue: {
            isFocusable: (element: HTMLElement) => element.tabIndex >= 0,
            isTabbable: (element: HTMLElement) => element.tabIndex >= 0,
          },
        },
      ],
    });

    settings = TestBed.inject(SettingsFacade);
    settings.openPanel();

    fixture = TestBed.createComponent(SettingsPanelComponent);
    await render();
  });

  async function render(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function panel(): HTMLElement {
    return fixture.nativeElement;
  }

  function closeButton(): HTMLButtonElement {
    return panel().querySelector('.settings-panel__close')!;
  }

  function focusTrapAnchorsActive(): boolean[] {
    return Array.from(panel().querySelectorAll('.cdk-focus-trap-anchor')).map((anchor) =>
      anchor.hasAttribute('tabindex'),
    );
  }

  it('shows a translated title', () => {
    expect(panel().querySelector('.settings-panel__title')!.textContent).toBe('Settings');
  });

  it('offers the language switcher in a "Language" section', () => {
    const section = panel().querySelector('app-settings-section')!;

    expect(section.querySelector('h2')!.textContent).toBe('Language');
    expect(section.querySelector('app-language-switcher')).not.toBeNull();
  });

  describe('closing', () => {
    it('has a translated accessible name and tooltip', () => {
      expect(closeButton().getAttribute('aria-label')).toBe('Close settings');
      expect(closeButton().title).toBe('Close settings');
    });

    it('closes the panel', () => {
      closeButton().click();

      expect(settings.showPanel()).toBe(false);
    });
  });

  describe('focus', () => {
    it('moves focus to its first control when it opens', () => {
      expect(document.activeElement).toBe(closeButton());
    });

    it('traps focus inside the panel', () => {
      expect(focusTrapAnchorsActive()).toEqual([true, true]);
    });

    it('releases the trap while the language list is open, so focus can reach the list', async () => {
      panel().querySelector<HTMLButtonElement>('app-language-switcher button')!.click();
      await render();

      expect(focusTrapAnchorsActive()).toEqual([false, false]);
    });
  });
});
