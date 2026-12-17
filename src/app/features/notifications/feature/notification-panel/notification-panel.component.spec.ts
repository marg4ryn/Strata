import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { InteractivityChecker } from '@angular/cdk/a11y';
import { MockService } from 'ng-mocks';

import { ContextLogger, LoggerService } from '@app/core/logger';
import { getTranslocoModule } from '@app/core/transloco';
import { NotificationsFacade } from '../../notifications.facade';
import { NotificationPanelComponent } from './notification-panel.component';

describe('NotificationPanelComponent', () => {
  let fixture: ComponentFixture<NotificationPanelComponent> | undefined;
  let facade: NotificationsFacade;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
      providers: [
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

    facade = TestBed.inject(NotificationsFacade);
    facade.openPanel();
    fixture = undefined;
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  /** Creates the panel on first call, then re-renders it. */
  async function render(): Promise<void> {
    fixture ??= TestBed.createComponent(NotificationPanelComponent);
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function panel(): HTMLElement {
    return fixture!.nativeElement;
  }

  function button(label: 'Clear all' | 'Close notifications'): HTMLButtonElement | undefined {
    return Array.from(
      panel().querySelectorAll<HTMLButtonElement>('.notification-panel__actions button'),
    ).find(
      (candidate) =>
        (candidate.getAttribute('aria-label') ?? candidate.textContent?.trim()) === label,
    );
  }

  function messages(): string[] {
    return Array.from(panel().querySelectorAll('.notification-item__message')).map((message) =>
      message.textContent!.trim(),
    );
  }

  function sendAnalysisNotifications(...repoNames: string[]): void {
    for (const repoName of repoNames) {
      facade.sendNotificationSuccess('analysisRun.notifications.success', { repoName });
    }
  }

  it('shows a translated title', async () => {
    await render();

    expect(panel().querySelector('.notification-panel__title')!.textContent).toBe('Notifications');
  });

  it('moves focus to its first control when it opens', async () => {
    await render();

    expect(document.activeElement).toBe(button('Close notifications'));
  });

  it('offers a translated close button that closes the panel', async () => {
    await render();
    const close = button('Close notifications')!;

    expect(close.title).toBe('Close notifications');

    close.click();

    expect(facade.showPanel()).toBe(false);
  });

  describe('without notifications', () => {
    beforeEach(() => render());

    it('says there are no notifications', () => {
      expect(panel().querySelector('.notification-panel__empty')!.textContent!.trim()).toBe(
        'No notifications',
      );
      expect(messages()).toEqual([]);
    });

    it('offers nothing to clear', () => {
      expect(button('Clear all')).toBeUndefined();
    });
  });

  describe('with notifications', () => {
    beforeEach(async () => {
      sendAnalysisNotifications('alpha', 'beta');
      await render();
    });

    it('lists the translated messages in the order they were sent', () => {
      expect(messages()).toEqual(['alpha analysis was successful.', 'beta analysis was successful.']);
      expect(panel().querySelector('.notification-panel__empty')).toBeNull();
    });

    it('removes a single notification', async () => {
      panel().querySelector<HTMLButtonElement>('.notification-item__close')!.click();
      await render();

      expect(messages()).toEqual(['beta analysis was successful.']);
    });

    it('clears all notifications and shows the empty state', async () => {
      button('Clear all')!.click();
      await render();

      expect(messages()).toEqual([]);
      expect(panel().querySelector('.notification-panel__empty')).not.toBeNull();
      expect(button('Clear all')).toBeUndefined();
    });

    it('shows a notification that arrives while the panel is open', async () => {
      sendAnalysisNotifications('gamma');
      await render();

      expect(messages()).toHaveLength(3);
      expect(facade.unreadNotificationsCount()).toBe(0);
    });
  });
});
