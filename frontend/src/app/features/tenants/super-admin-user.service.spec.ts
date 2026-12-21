import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { UserPage } from '../../core/models/user.models';
import { apiOk, springUserPage, superAdminUser } from '../../core/testing/tenant-fixtures';
import { SUPER_ADMIN_USERS_API, SuperAdminUserService } from './super-admin-user.service';

describe('SuperAdminUserService', () => {
  let service: SuperAdminUserService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(SuperAdminUserService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('should_not_send_an_empty_keyword', () => {
    service.search('  ', 0, 10).subscribe();

    const request = http.expectOne((r) => r.url === SUPER_ADMIN_USERS_API);
    expect(request.request.params.keys().sort()).toEqual(['page', 'size']);
    request.flush(apiOk(springUserPage([])));
  });

  it('should_convert_the_spring_page_into_a_user_page', () => {
    let result: UserPage | undefined;
    service.search('an', 1, 10).subscribe((page) => (result = page));

    const request = http.expectOne((r) => r.url === SUPER_ADMIN_USERS_API);
    expect(request.request.params.get('keyword')).toBe('an');
    expect(request.request.params.get('page')).toBe('1');
    request.flush(apiOk(springUserPage([superAdminUser()], { number: 1, totalPages: 3, last: false })));

    expect(result).toEqual({
      items: [superAdminUser()],
      pageNumber: 1,
      totalElements: 1,
      totalPages: 3,
      isLast: false,
    });
  });

  it('should_omit_a_blank_phone_and_trim_text_when_creating', () => {
    service.create({ email: ' chu@binhan.vn ', password: 'secret1', fullname: ' Chủ Mới ', phone: '  ' }).subscribe();

    const request = http.expectOne(SUPER_ADMIN_USERS_API);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ email: 'chu@binhan.vn', password: 'secret1', fullname: 'Chủ Mới' });
    request.flush(apiOk(superAdminUser()));
  });
});
