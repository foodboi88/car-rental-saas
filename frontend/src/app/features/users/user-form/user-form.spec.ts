import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';

import { failure, success } from '../../../core/testing/auth-fixtures';
import { BRANCHES_API } from '../../branches/branch.service';
import { TENANT_ROLES_API, TENANT_USERS_API } from '../tenant-user.service';
import { UserForm } from './user-form';

const ROLES = [{ id: 'r-staff', code: 'STAFF', name: 'Nhân viên' }];
const BRANCH_PAGE = { content: [{ id: 'b1', name: 'Cầu Giấy' }], number: 0, size: 100, totalElements: 1, totalPages: 1, last: true };
const DETAIL = {
  id: 'u1',
  fullname: 'Lê Văn An',
  email: 'an@x.vn',
  phone: '0912345678',
  isActive: true,
  role: ROLES[0],
  assignedBranches: [{ branchId: 'b-old', branchName: 'Chi nhánh cũ', address: null }],
  joinedAt: null,
  lastLoginAt: null,
  avatarURL: 'http://x/a.png',
  version: 3,
};

describe('UserForm', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<UserForm>;

  async function setup(userId: string | null): Promise<void> {
    TestBed.configureTestingModule({
      imports: [UserForm],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap(userId ? { userId } : {}) } } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(UserForm);
    http.expectOne(TENANT_ROLES_API).flush(success(ROLES));
    http.expectOne((request) => request.url === BRANCHES_API).flush(success(BRANCH_PAGE));
    if (userId) http.expectOne(`${TENANT_USERS_API}/${userId}`).flush(success(DETAIL));
    await fixture.whenStable();
  }

  const component = () => fixture.componentInstance;

  function fillNewStaff(): void {
    component().form.patchValue({ email: ' An@X.vn ', password: 'secret1', fullName: ' Lê Văn An ', roleId: 'r-staff' });
  }

  it('should_create_staff_with_a_lowercase_email_and_the_chosen_branch', async () => {
    await setup(null);
    fillNewStaff();
    component().toggleBranch('b1');

    component().submit();

    const request = http.expectOne(TENANT_USERS_API);
    expect(request.request.body).toEqual({
      email: 'an@x.vn',
      password: 'secret1',
      fullName: 'Lê Văn An',
      phone: null,
      roleId: 'r-staff',
      branchIds: ['b1'],
    });
    request.flush(success(DETAIL));
  });

  it('should_not_send_without_a_role', async () => {
    await setup(null);
    component().form.patchValue({ email: 'an@x.vn', password: 'secret1', fullName: 'An' });

    component().submit();

    http.expectNone(TENANT_USERS_API);
    expect(component().error('roleId')).toBe('Chọn vai trò');
  });

  it('should_show_a_taken_email_under_the_email_field', async () => {
    await setup(null);
    fillNewStaff();

    component().submit();
    http
      .expectOne(TENANT_USERS_API)
      .flush(failure('ERR_400', 'Email đã tồn tại trong hệ thống'), { status: 400, statusText: 'Bad Request' });

    expect(component().error('email')).toBe('Email đã tồn tại trong hệ thống');
  });

  it('should_keep_avatar_version_and_existing_assignments_when_updating', async () => {
    await setup('u1');

    component().submit();

    const request = http.expectOne(`${TENANT_USERS_API}/u1`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({
      fullname: 'Lê Văn An',
      phone: '0912345678',
      avatarUrl: 'http://x/a.png',
      roleId: 'r-staff',
      branchIds: ['b-old'],
      isActive: true,
      version: 3,
    });
    request.flush(success(DETAIL));
  });

  it('should_explain_a_failed_update_caused_by_stale_data', async () => {
    await setup('u1');

    component().submit();
    http.expectOne(`${TENANT_USERS_API}/u1`).flush(failure('ERR_500', 'Lỗi hệ thống nội bộ'), { status: 500, statusText: 'Error' });

    expect(component().errorMessage()).toContain('người khác thay đổi');
  });
});
