import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';

import { failure } from '../../../core/testing/auth-fixtures';
import { apiOk, superAdminUser, tenant, tenantDetail } from '../../../core/testing/tenant-fixtures';
import { TENANTS_API } from '../tenant.service';
import { TenantForm } from './tenant-form';

const OWNER = superAdminUser({ id: 'u-owner', fullname: 'Trần Thị Chủ', email: 'chu@binhan.vn' });

describe('TenantForm', () => {
  let http: HttpTestingController;
  let router: Router;
  let fixture: ComponentFixture<TenantForm>;
  let root: HTMLElement;

  function setup(tenantId: string | null): void {
    const params = tenantId ? { tenantId } : {};
    TestBed.configureTestingModule({
      imports: [TenantForm],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap(params) } } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(TenantForm);
    root = fixture.nativeElement as HTMLElement;
  }

  const component = () => fixture.componentInstance;
  const submit = async () => {
    root.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  };
  const fieldError = (id: string) => root.querySelector(`#${id}`)?.parentElement?.querySelector('.field-error')?.textContent?.trim();
  const createRequest = () => http.expectOne((r) => r.url === TENANTS_API && r.method === 'POST');

  describe('tạo nhà xe', () => {
    beforeEach(async () => {
      setup(null);
      await fixture.whenStable();
    });

    it('should_send_a_trimmed_lowercase_domain_the_chosen_owner_and_skip_blank_optional_fields', async () => {
      component().form.patchValue({ name: ' An Phát ', domain: ' An-Phat.VN ' });
      component().addAdmin(OWNER);

      await submit();

      const request = createRequest();
      expect(request.request.body).toEqual({ name: 'An Phát', domain: 'an-phat.vn', adminUserIds: ['u-owner'] });
      request.flush(apiOk(tenant({ id: 'new-id', name: 'An Phát' }), 'Tạo nhà xe thành công'));
      await fixture.whenStable();
      expect(router.navigate).toHaveBeenCalledWith(['/tenants', 'new-id'], { state: { notice: 'Đã tạo nhà xe An Phát.' } });
    });

    it('should_not_send_and_should_ask_for_an_owner_when_none_is_chosen', async () => {
      component().form.patchValue({ name: 'An Phát', domain: 'an-phat.vn' });

      await submit();

      http.expectNone((r) => r.url === TENANTS_API && r.method === 'POST');
      expect(root.textContent).toContain('Chọn ít nhất một chủ nhà xe');
    });

    it('should_not_add_the_same_owner_twice', () => {
      component().addAdmin(OWNER);
      component().addAdmin(OWNER);

      expect(component().selectedAdminIds()).toEqual(['u-owner']);
    });

    it('should_block_a_name_longer_than_255_characters_at_the_form', async () => {
      component().form.patchValue({ name: 'a'.repeat(256), domain: 'an-phat.vn' });
      component().addAdmin(OWNER);

      await submit();

      http.expectNone((r) => r.url === TENANTS_API && r.method === 'POST');
      expect(fieldError('name')).toBe('Tối đa 255 ký tự');
    });

    it('should_show_a_taken_domain_under_the_domain_field_and_keep_the_chosen_owners', async () => {
      component().form.patchValue({ name: 'An Phát', domain: 'an-phat.vn' });
      component().addAdmin(OWNER);

      await submit();
      createRequest().flush(failure('TENANT_DOMAIN_ALREADY_EXISTS', 'Domain của nhà xe đã được sử dụng'), {
        status: 409,
        statusText: 'Conflict',
      });
      await fixture.whenStable();

      expect(fieldError('domain')).toBe('Domain của nhà xe đã được sử dụng');
      expect(root.querySelector('.selected')?.textContent).toContain('chu@binhan.vn');
    });

    it('should_show_a_general_message_when_two_requests_race_for_the_same_domain', async () => {
      component().form.patchValue({ name: 'An Phát', domain: 'an-phat.vn' });
      component().addAdmin(OWNER);

      await submit();
      createRequest().flush(failure('DATA_INTEGRITY_CONFLICT', 'Dữ liệu gửi lên không hợp lệ hoặc xảy ra xung đột...'), {
        status: 409,
        statusText: 'Conflict',
      });
      await fixture.whenStable();

      expect(root.querySelector('.alert-error')?.textContent).toContain('xung đột');
    });

    it('should_show_validation_errors_from_the_backend_under_each_field', async () => {
      component().form.patchValue({ name: 'An Phát', domain: 'an-phat.vn' });
      component().addAdmin(OWNER);

      await submit();
      createRequest().flush(failure('VALIDATION_ERROR', 'Dữ liệu đầu vào không hợp lệ', { contactEmail: 'Email liên hệ không đúng định dạng' }), {
        status: 400,
        statusText: 'Bad Request',
      });
      await fixture.whenStable();

      expect(fieldError('contactEmail')).toBe('Email liên hệ không đúng định dạng');
    });
  });

  describe('sửa hồ sơ', () => {
    beforeEach(async () => {
      setup('tenant-1');
      http.expectOne(`${TENANTS_API}/tenant-1`).flush(apiOk(tenantDetail({ contactPhone: '0901112222', planTier: 'PRO' })));
      await fixture.whenStable();
    });

    it('should_show_domain_and_plan_as_read_only', () => {
      expect(root.querySelector<HTMLInputElement>('#domain')!.disabled).toBe(true);
      expect(root.textContent).toContain('PRO');
      expect(root.querySelector('app-user-picker')).toBeNull();
    });

    it('should_send_only_profile_fields_and_send_an_empty_string_to_clear_a_value', async () => {
      component().form.patchValue({ contactPhone: '' });

      await submit();

      const request = http.expectOne(`${TENANTS_API}/tenant-1`);
      expect(request.request.method).toBe('PUT');
      expect(request.request.body).toEqual({ name: 'Bình An Car', contactEmail: 'lienhe@binhan.vn', contactPhone: '', logoUrl: '' });
      request.flush(apiOk(tenant()));
      await fixture.whenStable();
      expect(router.navigate).toHaveBeenCalledWith(['/tenants', 'tenant-1'], { state: { notice: 'Đã lưu thay đổi.' } });
    });
  });

  it('should_show_the_backend_message_when_the_tenant_to_edit_does_not_exist', async () => {
    setup('missing');
    http
      .expectOne(`${TENANTS_API}/missing`)
      .flush(failure('TENANT_NOT_FOUND', 'Không tìm thấy nhà xe'), { status: 404, statusText: 'Not Found' });
    await fixture.whenStable();

    expect(root.querySelector('.alert-error')?.textContent).toContain('Không tìm thấy nhà xe');
    expect(root.querySelector('form')).toBeNull();
  });
});
