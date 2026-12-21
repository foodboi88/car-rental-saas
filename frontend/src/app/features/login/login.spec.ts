import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';

import { Login, LOGOUT_REASON_MESSAGES } from './login';

describe('Login', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [Login],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(Login);
    root = fixture.nativeElement as HTMLElement;
    await TestBed.inject(ApplicationRef).whenStable();
  });

  const passwordInput = () => root.querySelector<HTMLInputElement>('#password')!;
  const toggle = () => root.querySelector<HTMLButtonElement>('.input-toggle')!;

  it('should_hide_the_password_and_offer_to_show_it_by_default', () => {
    expect(passwordInput().type).toBe('password');
    expect(toggle().getAttribute('aria-label')).toBe('Hiện mật khẩu');
    expect(toggle().querySelector('svg')).not.toBeNull();
  });

  it('should_show_the_password_when_the_eye_button_is_pressed', async () => {
    toggle().click();
    await TestBed.inject(ApplicationRef).whenStable();

    expect(passwordInput().type).toBe('text');
    expect(toggle().getAttribute('aria-label')).toBe('Ẩn mật khẩu');
  });

  it('should_hide_the_password_again_when_the_eye_button_is_pressed_twice', async () => {
    toggle().click();
    await TestBed.inject(ApplicationRef).whenStable();
    toggle().click();
    await TestBed.inject(ApplicationRef).whenStable();

    expect(passwordInput().type).toBe('password');
  });

  describe('demo accounts', () => {
    const settle = () => TestBed.inject(ApplicationRef).whenStable();
    const emailInput = () => root.querySelector<HTMLInputElement>('#email')!;
    const demoButton = (label: string) =>
      Array.from(root.querySelectorAll<HTMLButtonElement>('.demo-list button')).find((b) => b.textContent?.trim() === label)!;

    it('should_offer_one_account_for_each_role_and_each_login_situation', () => {
      const labels = Array.from(root.querySelectorAll('.demo-list button')).map((b) => b.textContent?.trim());

      expect(labels).toEqual([
        'Super Admin',
        'Chủ 2 nhà xe',
        'Nhân viên',
        'Cộng tác viên',
        'Nhân viên 2 nhà xe',
        'Tài khoản bị khóa',
        'Chưa có nhà xe',
      ]);
    });

    it('should_fill_email_and_password_without_submitting', async () => {
      demoButton('Super Admin').click();
      await settle();

      expect(emailInput().value).toBe('superadmin@carrental.vn');
      expect(passwordInput().value).not.toBe('');
      TestBed.inject(HttpTestingController).expectNone('/api/v1/auth/login');
    });

    it('should_replace_both_fields_when_another_account_is_chosen', async () => {
      demoButton('Cộng tác viên').click();
      await settle();
      const demoPassword = passwordInput().value;
      passwordInput().value = 'edited-value';
      passwordInput().dispatchEvent(new Event('input'));
      demoButton('Nhân viên').click();
      await settle();

      expect(emailInput().value).toBe('staff@rentcarhanoi.vn');
      expect(passwordInput().value).toBe(demoPassword);
    });
  });
});

describe('Login reason notice', () => {
  async function renderWithReason(reason: string | null): Promise<HTMLElement> {
    TestBed.configureTestingModule({
      imports: [Login],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap(reason ? { reason } : {}) } },
        },
      ],
    });
    const fixture = TestBed.createComponent(Login);
    await TestBed.inject(ApplicationRef).whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  const notice = (root: HTMLElement) => root.querySelector('.alert-info')?.textContent?.trim() ?? null;

  it.each(Object.entries(LOGOUT_REASON_MESSAGES))('should_explain_the_%s_reason', async (reason, message) => {
    expect(notice(await renderWithReason(reason))).toBe(message);
  });

  it('should_show_no_notice_without_a_reason', async () => {
    expect(notice(await renderWithReason(null))).toBeNull();
  });

  it('should_ignore_an_unknown_reason', async () => {
    expect(notice(await renderWithReason('whatever'))).toBeNull();
  });
});
