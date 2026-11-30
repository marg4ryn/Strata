import { TestBed } from '@angular/core/testing';
import { MockService } from 'ng-mocks';

import { ContextLogger, LoggerService } from '@app/core/logger';
import { NotificationsFacade } from './notifications.facade';
import type { NotificationType } from './notifications.model';

/**
 * The notifications module is tested through its public API only. The service, store and
 * storage inside are real; the boundaries are sessionStorage (jsdom), the clock and the console.
 */
describe('NotificationsFacade', () => {
  const NOW = new Date(2026, 0, 15, 12, 0, 0).getTime();

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    configure();
  });

  afterEach(() => {
    vi.useRealTimers();
    sessionStorage.clear();
  });

  function configure(): void {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: LoggerService,
          useValue: MockService(LoggerService, { withContext: () => MockService(ContextLogger) }),
        },
      ],
    });
  }

  function facade(): NotificationsFacade {
    return TestBed.inject(NotificationsFacade);
  }

  /** Simulates a page reload: new injector, same sessionStorage. */
  function reloadApp(): void {
    TestBed.resetTestingModule();
    configure();
    facade().loadNotifications();
  }

  function messages(): string[] {
    return (
      facade()
        .notifications()
        ?.map((notification) => notification.messageKey) ?? []
    );
  }

  function send(messageKey: string): void {
    facade().sendNotificationInfo(messageKey);
  }

  it('starts with no notifications and a closed panel', () => {
    expect(facade().notifications()).toBeNull();
    expect(facade().unreadNotificationsCount()).toBe(0);
    expect(facade().showPanel()).toBe(false);
  });

  describe('sending', () => {
    it.each<
      [NotificationType, (f: NotificationsFacade) => NotificationsFacade['sendNotificationInfo']]
    >([
      ['success', (f) => f.sendNotificationSuccess.bind(f)],
      ['info', (f) => f.sendNotificationInfo.bind(f)],
      ['warning', (f) => f.sendNotificationWarning.bind(f)],
      ['error', (f) => f.sendNotificationError.bind(f)],
    ])('adds a %s notification with its message, params and time', (type, sender) => {
      sender(facade())('analysisRun.notifications.success', { repoName: 'strata' });

      expect(facade().notifications()).toEqual([
        {
          id: expect.any(String),
          type,
          messageKey: 'analysisRun.notifications.success',
          params: { repoName: 'strata' },
          sentAt: NOW,
        },
      ]);
    });

    it('keeps notifications in the order they were sent', () => {
      send('first');
      send('second');

      expect(messages()).toEqual(['first', 'second']);
    });

    it('gives every notification a unique id, even within the same millisecond', () => {
      send('first');
      send('second');

      const [first, second] = facade().notifications()!;
      expect(first.id).not.toBe(second.id);
    });
  });

  describe('unread count', () => {
    it('counts notifications received while the panel is closed', () => {
      send('first');
      send('second');

      expect(facade().unreadNotificationsCount()).toBe(2);
    });

    it('does not count notifications received while the panel is open', () => {
      facade().openPanel();
      send('first');

      expect(facade().unreadNotificationsCount()).toBe(0);
    });

    it('resets when the panel is opened', () => {
      send('first');
      facade().openPanel();

      expect(facade().unreadNotificationsCount()).toBe(0);
    });

    it('counts again after the panel is closed', () => {
      facade().openPanel();
      facade().closePanel();
      send('first');

      expect(facade().showPanel()).toBe(false);
      expect(facade().unreadNotificationsCount()).toBe(1);
    });
  });

  it('ignores removal when there are no notifications', () => {
    facade().removeNotification('unknown');

    expect(facade().notifications()).toBeNull();
    expect(sessionStorage.getItem('notifications')).toBeNull();
  });

  describe('removing', () => {
    beforeEach(() => {
      send('first');
      send('second');
    });

    function idOf(messageKey: string): string {
      return facade()
        .notifications()!
        .find((n) => n.messageKey === messageKey)!.id;
    }

    it('removes only the chosen notification, even when sent in the same millisecond', () => {
      facade().removeNotification(idOf('first'));

      expect(messages()).toEqual(['second']);
    });

    it('leaves no notifications after removing the last one', () => {
      facade().removeNotification(idOf('first'));
      facade().removeNotification(idOf('second'));

      expect(facade().notifications()).toBeNull();
    });

    it('ignores an unknown id', () => {
      facade().removeNotification('unknown');

      expect(messages()).toEqual(['first', 'second']);
    });

    it('clears all notifications', () => {
      facade().clearNotifications();

      expect(facade().notifications()).toBeNull();
    });
  });

  describe('after a page reload', () => {
    it('restores notifications and the unread count', () => {
      send('first');
      send('second');

      reloadApp();

      expect(messages()).toEqual(['first', 'second']);
      expect(facade().unreadNotificationsCount()).toBe(2);
    });

    it('remembers that notifications were read', () => {
      send('first');
      facade().openPanel();

      reloadApp();

      expect(facade().unreadNotificationsCount()).toBe(0);
    });

    it('remembers removed and cleared notifications', () => {
      send('first');
      send('second');
      send('third');
      facade().removeNotification(facade().notifications()![0].id);

      reloadApp();
      expect(messages()).toEqual(['second', 'third']);

      facade().clearNotifications();
      reloadApp();
      expect(facade().notifications()).toBeNull();
    });

    it('remembers removing the last notification', () => {
      send('first');
      facade().removeNotification(facade().notifications()![0].id);

      reloadApp();

      expect(facade().notifications()).toBeNull();
    });

    it('starts empty when the stored data is corrupted', () => {
      sessionStorage.setItem('notifications', '{not json');
      sessionStorage.setItem('unreadNotificationsCount', '{not json');

      reloadApp();

      expect(facade().notifications()).toBeNull();
      expect(facade().unreadNotificationsCount()).toBe(0);
    });
  });
});
