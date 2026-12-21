import { TestBed } from '@angular/core/testing';

import { NotificationService, TOAST_DURATION_MS } from './notification.service';

describe('NotificationService', () => {
  let notifications: NotificationService;

  beforeEach(() => {
    vi.useFakeTimers();
    notifications = TestBed.inject(NotificationService);
  });

  afterEach(() => vi.useRealTimers());

  it('should_show_a_toast_and_hide_it_after_the_duration', () => {
    notifications.show('Đã lưu', 'success');

    expect(notifications.toasts()).toMatchObject([{ message: 'Đã lưu', kind: 'success' }]);

    vi.advanceTimersByTime(TOAST_DURATION_MS);

    expect(notifications.toasts()).toEqual([]);
  });

  it('should_remove_only_the_dismissed_toast', () => {
    notifications.show('Một');
    notifications.show('Hai');

    notifications.dismiss(notifications.toasts()[0].id);

    expect(notifications.toasts().map((toast) => toast.message)).toEqual(['Hai']);
  });

  it('should_raise_and_clear_the_tab_mismatch_flag', () => {
    notifications.raiseTabMismatch();
    expect(notifications.tabMismatch()).toBe(true);

    notifications.clearTabMismatch();
    expect(notifications.tabMismatch()).toBe(false);
  });
});
