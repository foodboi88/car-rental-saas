import { Location } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';

import { TenantDetail as TenantDetailData } from '../../../core/models/tenant.models';
import { failure } from '../../../core/testing/auth-fixtures';
import { apiOk, superAdminUser, tenant, tenantAdmin, tenantDetail } from '../../../core/testing/tenant-fixtures';
import { TENANTS_API } from '../tenant.service';
import { TenantDetail } from './tenant-detail';

const TENANT_URL = `${TENANTS_API}/tenant-1`;
const OWNER_1 = tenantAdmin({ userId: 'u1', fullName: 'Nguyễn Văn Một', email: 'mot@binhan.vn' });
const OWNER_2 = tenantAdmin({ userId: 'u2', fullName: 'Trần Thị Hai', email: 'hai@binhan.vn' });
const CONFLICT = { status: 409, statusText: 'Conflict' };

describe('TenantDetail', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<TenantDetail>;
  let root: HTMLElement;

  async function render(detail: TenantDetailData = tenantDetail({}, [OWNER_1, OWNER_2]), state: object | null = null) {
    TestBed.configureTestingModule({
      imports: [TenantDetail],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ tenantId: 'tenant-1' }) } } },
        { provide: Location, useValue: { getState: () => state } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(TenantDetail);
    root = fixture.nativeElement as HTMLElement;
    http.expectOne(TENANT_URL).flush(apiOk(detail));
    await fixture.whenStable();
  }

  const settle = () => fixture.whenStable();
  const text = () => root.textContent ?? '';
  const button = (label: string, scope: ParentNode = root) =>
    Array.from(scope.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.includes(label));
  const removeButtons = () => Array.from(root.querySelectorAll<HTMLButtonElement>('.admins button'));
  const confirmBox = () => root.querySelector('.confirm');

  it('should_show_the_tenant_and_its_owners', async () => {
    await render();

    expect(text()).toContain('Bình An Car');
    expect(text()).toContain('binhan-car.vn');
    expect(text()).toContain('Chủ nhà xe (2)');
    expect(text()).toContain('mot@binhan.vn');
  });

  it('should_show_the_notice_passed_from_the_previous_screen', async () => {
    await render(undefined, { notice: 'Đã tạo nhà xe Bình An Car.' });

    expect(root.querySelector('.alert-success')?.textContent).toContain('Đã tạo nhà xe Bình An Car.');
  });

  it('should_show_a_not_found_screen_when_the_tenant_does_not_exist', async () => {
    TestBed.configureTestingModule({
      imports: [TenantDetail],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ tenantId: 'tenant-1' }) } } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(TenantDetail);
    root = fixture.nativeElement as HTMLElement;
    http.expectOne(TENANT_URL).flush(failure('TENANT_NOT_FOUND', 'Không tìm thấy nhà xe'), { status: 404, statusText: 'Not Found' });
    await fixture.whenStable();

    expect(text()).toContain('Không tìm thấy nhà xe. Có thể đường dẫn sai.');
  });

  describe('khóa và mở khóa', () => {
    it('should_ask_before_locking_then_update_the_status_and_keep_the_owners', async () => {
      await render();

      button('Khóa')!.click();
      await settle();
      expect(confirmBox()?.textContent).toContain('Khóa nhà xe');

      button('Xác nhận')!.click();
      const request = http.expectOne(`${TENANT_URL}/status`);
      expect(request.request.body).toEqual({ isActive: false });
      request.flush(apiOk(tenant({ isActive: false })));
      await settle();

      expect(text()).toContain('Đã khóa nhà xe.');
      expect(button('Mở khóa')).toBeDefined();
      expect(text()).toContain('Chủ nhà xe (2)');
    });

    it('should_not_call_the_backend_when_locking_is_cancelled', async () => {
      await render();

      button('Khóa')!.click();
      await settle();
      button('Hủy', confirmBox()!)!.click();
      await settle();

      http.expectNone(`${TENANT_URL}/status`);
      expect(confirmBox()).toBeNull();
    });
  });

  describe('gỡ chủ', () => {
    it('should_remove_an_owner_after_confirmation_and_use_the_returned_detail', async () => {
      await render();

      removeButtons()[1].click();
      await settle();
      expect(confirmBox()?.textContent).toContain('Trần Thị Hai');

      button('Xác nhận')!.click();
      const request = http.expectOne(`${TENANT_URL}/admins/u2`);
      expect(request.request.method).toBe('DELETE');
      request.flush(apiOk(tenantDetail({}, [OWNER_1])));
      await settle();

      expect(text()).toContain('Chủ nhà xe (1)');
      expect(removeButtons()[0].disabled).toBe(true);
      expect(text()).toContain('Nhà xe phải còn ít nhất một chủ');
    });

    it('should_disable_removal_when_only_one_owner_is_left', async () => {
      await render(tenantDetail({}, [OWNER_1]));

      expect(removeButtons()[0].disabled).toBe(true);
    });

    it('should_show_the_backend_message_and_reload_when_the_last_owner_cannot_be_removed', async () => {
      await render();

      removeButtons()[0].click();
      await settle();
      button('Xác nhận')!.click();
      http
        .expectOne(`${TENANT_URL}/admins/u1`)
        .flush(failure('TENANT_LAST_ADMIN_CANNOT_BE_REMOVED', 'Không thể gỡ chủ cuối cùng của nhà xe'), CONFLICT);
      await settle();

      expect(root.querySelector('.alert-error')?.textContent).toContain('Không thể gỡ chủ cuối cùng');
      http.expectOne(TENANT_URL).flush(apiOk(tenantDetail({}, [OWNER_1])));
      await settle();
      expect(text()).toContain('Chủ nhà xe (1)');
    });
  });

  describe('thêm chủ', () => {
    const NEW_OWNER = superAdminUser({ id: 'u3', fullname: 'Lê Văn Ba', email: 'ba@binhan.vn' });

    it('should_ask_with_the_role_change_warning_before_adding_the_picked_account', async () => {
      await render();

      fixture.componentInstance.onPicked(NEW_OWNER);
      await settle();

      expect(confirmBox()?.textContent).toContain('Lê Văn Ba');
      expect(confirmBox()?.textContent).toContain('vai trò sẽ đổi thành chủ');

      button('Xác nhận')!.click();
      const request = http.expectOne(`${TENANT_URL}/admins`);
      expect(request.request.body).toEqual({ userId: 'u3' });
      request.flush(apiOk(tenantDetail({}, [OWNER_1, OWNER_2, tenantAdmin({ userId: 'u3', fullName: 'Lê Văn Ba', email: 'ba@binhan.vn' })])));
      await settle();

      expect(text()).toContain('Chủ nhà xe (3)');
      expect(text()).toContain('Đã gán Lê Văn Ba (ba@binhan.vn) làm chủ nhà xe.');
    });

    it('should_allow_adding_an_owner_to_a_locked_tenant', async () => {
      await render(tenantDetail({ isActive: false }, [OWNER_1]));

      expect(button('Thêm chủ')!.disabled).toBe(false);
    });

    it('should_show_the_backend_message_and_reload_when_the_account_is_already_an_owner', async () => {
      await render();

      fixture.componentInstance.onPicked(NEW_OWNER);
      await settle();
      button('Xác nhận')!.click();
      http
        .expectOne(`${TENANT_URL}/admins`)
        .flush(failure('TENANT_ADMIN_ALREADY_ASSIGNED', 'Tài khoản này đã là chủ của nhà xe'), CONFLICT);
      await settle();

      expect(root.querySelector('.alert-error')?.textContent).toContain('đã là chủ của nhà xe');
      http.expectOne(TENANT_URL).flush(apiOk(tenantDetail({}, [OWNER_1, OWNER_2])));
    });
  });
});
