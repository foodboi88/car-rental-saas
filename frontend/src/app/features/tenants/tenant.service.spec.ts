import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { PageResponse } from '../../core/models/api.models';
import { Tenant, TenantDetail } from '../../core/models/tenant.models';
import { apiOk, tenant, tenantDetail, tenantPage } from '../../core/testing/tenant-fixtures';
import { TENANTS_API, TenantService } from './tenant.service';

describe('TenantService', () => {
  let service: TenantService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(TenantService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('should_send_only_paging_params_when_there_is_no_keyword_and_no_status_filter', () => {
    service.list({ keyword: '  ', isActive: null, page: 0, size: 10 }).subscribe();

    const request = http.expectOne((r) => r.url === TENANTS_API);
    expect(request.request.method).toBe('GET');
    expect(request.request.params.keys().sort()).toEqual(['page', 'size']);
    request.flush(apiOk(tenantPage([])));
  });

  it('should_send_trimmed_keyword_and_status_filter_including_false', () => {
    service.list({ keyword: ' An ', isActive: false, page: 2, size: 10 }).subscribe();

    const request = http.expectOne((r) => r.url === TENANTS_API);
    expect(request.request.params.get('keyword')).toBe('An');
    expect(request.request.params.get('isActive')).toBe('false');
    expect(request.request.params.get('page')).toBe('2');
    request.flush(apiOk(tenantPage([])));
  });

  it('should_return_the_page_response_unwrapped', () => {
    let result: PageResponse<Tenant> | undefined;
    service.list({ keyword: '', isActive: null, page: 0, size: 10 }).subscribe((page) => (result = page));

    http.expectOne((r) => r.url === TENANTS_API).flush(apiOk(tenantPage([tenant()])));

    expect(result?.items[0].name).toBe('Bình An Car');
  });

  it('should_return_tenant_and_admins_for_the_detail', () => {
    let result: TenantDetail | undefined;
    service.get('t1').subscribe((detail) => (result = detail));

    http.expectOne(`${TENANTS_API}/t1`).flush(apiOk(tenantDetail()));

    expect(result?.tenantAdmins[0].fullName).toBe('Nguyễn Văn Bình');
  });

  it('should_post_the_create_request_as_given', () => {
    service.create({ name: 'An Phát', domain: 'an-phat.vn', adminUserIds: ['u1'] }).subscribe();

    const request = http.expectOne(TENANTS_API);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ name: 'An Phát', domain: 'an-phat.vn', adminUserIds: ['u1'] });
    request.flush(apiOk(tenant()));
  });

  it('should_put_only_profile_fields_when_updating', () => {
    service.update('t1', { name: 'An Phát', logoUrl: '', contactEmail: '', contactPhone: '' }).subscribe();

    const request = http.expectOne(`${TENANTS_API}/t1`);
    expect(request.request.method).toBe('PUT');
    expect(Object.keys(request.request.body).sort()).toEqual(['contactEmail', 'contactPhone', 'logoUrl', 'name']);
    request.flush(apiOk(tenant()));
  });

  it('should_patch_the_status', () => {
    service.setActive('t1', false).subscribe();

    const request = http.expectOne(`${TENANTS_API}/t1/status`);
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ isActive: false });
    request.flush(apiOk(tenant({ isActive: false })));
  });

  it('should_post_the_user_id_when_adding_an_admin', () => {
    service.addAdmin('t1', 'u1').subscribe();

    const request = http.expectOne(`${TENANTS_API}/t1/admins`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ userId: 'u1' });
    request.flush(apiOk(tenantDetail()));
  });

  it('should_delete_the_admin_membership_when_removing_an_admin', () => {
    service.removeAdmin('t1', 'u1').subscribe();

    const request = http.expectOne(`${TENANTS_API}/t1/admins/u1`);
    expect(request.request.method).toBe('DELETE');
    request.flush(apiOk(tenantDetail()));
  });
});
