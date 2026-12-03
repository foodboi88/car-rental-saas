import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { SESSIONS_API } from '../../core/auth/session.service';
import { NotificationService } from '../../core/notify/notification.service';
import { failure, success, userSession } from '../../core/testing/auth-fixtures';
import { Sessions } from './sessions';

const CURRENT = userSession({ id: 's-current', deviceName: 'Chrome máy công ty', isCurrent: true });
const OTHER = userSession({ id: 's-other', deviceName: 'Safari điện thoại', lastActiveAt: '2026-12-03T01:00:00Z' });

describe('Sessions', () => {
  let http: HttpTestingController;
  let root: HTMLElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [Sessions],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    root = TestBed.createComponent(Sessions).nativeElement as HTMLElement;
    http.expectOne(SESSIONS_API).flush({ success: true, data: [OTHER, CURRENT], timestamp: 't' });
    await settle();
  });

  afterEach(() => http.verify());

  const settle = () => TestBed.inject(ApplicationRef).whenStable();
  const cards = () => Array.from(root.querySelectorAll('.session'));
  const button = (scope: ParentNode, label: string) =>
    Array.from(scope.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.includes(label));

  it('should_show_a_generic_browser_icon_for_an_unrecognised_device_name', () => {
    expect(cards()[0].querySelector('app-browser-icon svg')!.getAttribute('data-browser')).toBe('other');
  });

  it('should_list_the_current_device_first_without_a_revoke_button', () => {
    expect(cards()[0].textContent).toContain('Chrome máy công ty');
    expect(cards()[0].textContent).toContain('Thiết bị này');
    expect(button(cards()[0], 'Thu hồi')).toBeUndefined();
    expect(button(cards()[1], 'Thu hồi')).toBeDefined();
  });

  it('should_ask_for_confirmation_then_revoke_and_reload_the_list', async () => {
    button(cards()[1], 'Thu hồi')!.click();
    await settle();
    expect(cards()[1].textContent).toContain('Người đang dùng nó sẽ phải đăng nhập lại');

    button(cards()[1].querySelector('.confirm')!, 'Thu hồi')!.click();
    http.expectOne({ method: 'DELETE', url: `${SESSIONS_API}/s-other` }).flush(success('s-other'));
    http.expectOne(SESSIONS_API).flush({ success: true, data: [CURRENT], timestamp: 't' });
    await settle();

    expect(cards()).toHaveLength(1);
    expect(TestBed.inject(NotificationService).toasts()[0]?.message).toContain('Safari điện thoại');
  });

  it('should_keep_the_list_and_show_the_backend_message_when_revoking_fails', async () => {
    button(cards()[1], 'Thu hồi')!.click();
    await settle();
    button(cards()[1].querySelector('.confirm')!, 'Thu hồi')!.click();

    http
      .expectOne(`${SESSIONS_API}/s-other`)
      .flush(failure('ERR_404', 'Không tìm thấy phiên'), { status: 404, statusText: 'Not Found' });
    await settle();

    expect(cards()).toHaveLength(2);
    expect(TestBed.inject(NotificationService).toasts()[0]?.message).toBe('Không tìm thấy phiên');
  });

  it('should_log_out_the_other_devices_and_report_how_many', async () => {
    button(root, 'Đăng xuất các thiết bị khác')!.click();
    await settle();
    button(root.querySelector('.confirm')!, 'Đăng xuất')!.click();

    http.expectOne({ method: 'POST', url: `${SESSIONS_API}/revoke-others` }).flush(success({ revokedCount: 1 }));
    http.expectOne(SESSIONS_API).flush({ success: true, data: [CURRENT], timestamp: 't' });
    await settle();

    expect(TestBed.inject(NotificationService).toasts()[0]?.message).toBe('Đã đăng xuất 1 thiết bị khác.');
    expect(button(root, 'Đăng xuất các thiết bị khác')).toBeUndefined();
  });
});
