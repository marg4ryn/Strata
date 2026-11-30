import { signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { InteractivityChecker } from '@angular/cdk/a11y';
import { OverlayContainer } from '@angular/cdk/overlay';
import { MockService } from 'ng-mocks';

import { getTranslocoModule } from '@app/core/transloco';
import { AnalysisHistoryFacade } from '@app/features/analysis-history';
import { AnalysisRunFacade } from '@app/features/analysis-run';
import { NotificationsFacade } from '@app/features/notifications';
import { SettingsFacade } from '@app/features/settings';
import { HeaderComponent } from './header.component';

/** A facade stub whose panel state behaves like the real one. */
function panelState() {
  const showPanel = signal(false);
  return {
    showPanel,
    openPanel: vi.fn(() => showPanel.set(true)),
    closePanel: vi.fn(() => showPanel.set(false)),
  };
}

type Trigger = 'Notifications' | 'Analysis history' | 'Settings';

describe('HeaderComponent', () => {
  let fixture: ComponentFixture<HeaderComponent>;
  let overlay: HTMLElement;
  let unreadCount: ReturnType<typeof signal<number>>;
  let notifications: NotificationsFacade;
  let history: AnalysisHistoryFacade;
  let settings: SettingsFacade;
  let analysisRun: AnalysisRunFacade;

  beforeEach(async () => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);

    unreadCount = signal(0);
    notifications = MockService(NotificationsFacade, {
      ...panelState(),
      unreadNotificationsCount: unreadCount,
      notifications: signal([]),
    });
    history = MockService(AnalysisHistoryFacade, {
      ...panelState(),
      analysisHistory: signal([]),
    });
    settings = MockService(SettingsFacade, panelState());
    analysisRun = MockService(AnalysisRunFacade);

    await TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
      providers: [
        { provide: NotificationsFacade, useValue: notifications },
        { provide: AnalysisHistoryFacade, useValue: history },
        { provide: SettingsFacade, useValue: settings },
        { provide: AnalysisRunFacade, useValue: analysisRun },
        // jsdom has no layout, so CDK would consider every element non-focusable.
        {
          provide: InteractivityChecker,
          useValue: { isFocusable: () => true, isTabbable: () => true },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(HeaderComponent);
    overlay = TestBed.inject(OverlayContainer).getContainerElement();
    await render();
  });

  async function render(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function logo(): HTMLButtonElement {
    return fixture.nativeElement.querySelector('.header__logo');
  }

  function trigger(label: Trigger): HTMLButtonElement {
    return fixture.nativeElement.querySelector(`.header__actions button[aria-label="${label}"]`);
  }

  function badge(): HTMLElement | null {
    return trigger('Notifications').querySelector('[trigger-badge]');
  }

  function dialogButton(label: 'Cancel' | 'Confirm'): HTMLButtonElement {
    const buttons = Array.from(
      overlay.querySelectorAll<HTMLButtonElement>('[role="dialog"] button'),
    );
    return buttons.find((button) => button.textContent?.trim() === label)!;
  }

  describe('starting a new analysis', () => {
    it('offers the logo as a translated button', () => {
      expect(logo().getAttribute('aria-label')).toBe('Start a new analysis');
    });

    it('asks for confirmation first', async () => {
      logo().click();
      await render();

      expect(overlay.querySelector('[role="dialog"]')!.textContent).toContain(
        'Start a new analysis?',
      );
      expect(analysisRun.navigateToStartNewAnalysis).not.toHaveBeenCalled();
    });

    it('starts a new analysis once confirmed', async () => {
      logo().click();
      await render();

      dialogButton('Confirm').click();
      await fixture.whenStable();

      expect(analysisRun.navigateToStartNewAnalysis).toHaveBeenCalledOnce();
    });

    it('does nothing when cancelled', async () => {
      logo().click();
      await render();

      dialogButton('Cancel').click();
      await fixture.whenStable();

      expect(analysisRun.navigateToStartNewAnalysis).not.toHaveBeenCalled();
    });
  });

  describe('panels', () => {
    it('offers a translated trigger for each panel', () => {
      const labels = Array.from<HTMLButtonElement>(
        fixture.nativeElement.querySelectorAll('.header__actions button'),
      ).map((button) => button.getAttribute('aria-label'));

      expect(labels).toEqual(['Notifications', 'Analysis history', 'Settings']);
    });

    it.each<[Trigger, () => { openPanel: unknown }, string]>([
      ['Notifications', () => notifications, 'app-notification-panel'],
      ['Analysis history', () => history, 'app-analysis-history-panel'],
      ['Settings', () => settings, 'app-settings-panel'],
    ])('opens the %s panel', async (label, facade, panelSelector) => {
      trigger(label).click();
      await render();

      expect(facade().openPanel).toHaveBeenCalledOnce();
      expect(overlay.querySelector(panelSelector)).not.toBeNull();
    });

    it('keeps only one panel open at a time', async () => {
      trigger('Notifications').click();
      await render();
      trigger('Settings').click();
      await render();

      expect(notifications.closePanel).toHaveBeenCalled();
      expect(overlay.querySelector('app-notification-panel')).toBeNull();
      expect(overlay.querySelector('app-settings-panel')).not.toBeNull();
    });
  });

  describe('unread notifications badge', () => {
    it('is hidden when there are no unread notifications', () => {
      expect(badge()).toBeNull();
    });

    it.each([
      [1, '1'],
      [9, '9'],
      [10, '9+'],
      [15, '9+'],
    ])('shows %i unread notifications as "%s"', async (count, expected) => {
      unreadCount.set(count);
      await render();

      expect(badge()!.textContent!.trim()).toBe(expected);
    });
  });
});
