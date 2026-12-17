import { Component, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { getTranslocoModule } from '@app/core/transloco';
import type { Notification, NotificationType } from '../../notifications.model';
import { NotificationItemComponent } from './notification-item.component';

const TYPES: NotificationType[] = ['success', 'info', 'warning', 'error'];

const NOTIFICATION: Notification = {
  id: 'notification-1',
  type: 'success',
  messageKey: 'analysisRun.notifications.success',
  params: { repoName: 'strata' },
  // Local time, so the expected text does not depend on the time zone.
  sentAt: new Date(2024, 0, 28, 9, 0, 0).getTime(),
};

@Component({
  imports: [NotificationItemComponent],
  template: `<app-notification-item
    [notification]="notification()"
    (remove)="removed.push($event)"
  />`,
})
class HostComponent {
  readonly notification = signal(NOTIFICATION);
  readonly removed: string[] = [];
}

describe('NotificationItemComponent', () => {
  let fixture: ComponentFixture<HostComponent>;

  beforeEach(async () => {
    TestBed.configureTestingModule({ imports: [getTranslocoModule()] });

    fixture = TestBed.createComponent(HostComponent);
    await render();
  });

  async function render(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function item(): HTMLElement {
    return fixture.nativeElement.querySelector('app-notification-item');
  }

  function text(selector: string): string {
    // Newer ICU versions put a narrow no-break space before AM/PM.
    return item().querySelector(selector)!.textContent!.trim().replace(/\s/g, ' ');
  }

  function removeButton(): HTMLButtonElement {
    return item().querySelector('.notification-item__close')!;
  }

  it('shows the translated message with its params', () => {
    expect(text('.notification-item__message')).toBe('strata analysis was successful.');
  });

  it('shows a message without params', async () => {
    fixture.componentInstance.notification.set({
      ...NOTIFICATION,
      messageKey: 'notifications.panel.empty',
      params: undefined,
    });
    await render();

    expect(text('.notification-item__message')).toBe('No notifications');
  });

  it('shows when the notification was sent', () => {
    expect(text('.notification-item__time')).toBe('Jan 28, 2024, 9:00:00 AM');
  });

  it('offers a translated remove button', () => {
    expect(removeButton().getAttribute('aria-label')).toBe('Remove notification');
    expect(removeButton().title).toBe('Remove notification');
  });

  it('asks to remove the notification by its id', () => {
    removeButton().click();

    expect(fixture.componentInstance.removed).toEqual(['notification-1']);
  });

  it.each(TYPES)('is styled only as a %s notification', async (type) => {
    fixture.componentInstance.notification.set({ ...NOTIFICATION, type });
    await render();

    const typeClasses = TYPES.map((candidate) => `notification-item--${candidate}`).filter(
      (className) => item().classList.contains(className),
    );
    expect(typeClasses).toEqual([`notification-item--${type}`]);
  });
});
