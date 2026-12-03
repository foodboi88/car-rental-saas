import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';

import { failure, success } from '../../../core/testing/auth-fixtures';
import { TENANT_USERS_API } from '../tenant-user.service';
import { UserDetail } from './user-detail';

describe('UserDetail', () => {
  const url = TENANT_USERS_API + '/u1';
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ userId: 'u1' }) } },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('renders the role and branches returned by the current tenant', () => {
    const fixture = TestBed.createComponent(UserDetail);
    http.expectOne({ url, method: 'GET' }).flush(success({
      id: 'u1', fullname: 'Nguyễn An', email: 'an@example.com', isActive: true,
      role: { code: 'STAFF', name: 'Nhân viên', id: 'r1' },
      assignedBranches: [{ branchId: 'b1', branchName: 'Cầu Giấy', address: null }],
    }));

    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Cầu Giấy');
    expect(fixture.nativeElement.textContent).toContain('Nhân viên');
    expect(fixture.nativeElement.textContent).toContain('an@example.com');
  });

  it('shows a tenant-specific message if the membership has been removed', () => {
    const fixture = TestBed.createComponent(UserDetail);
    http.expectOne({ url, method: 'GET' }).flush(
      failure('ERR_404', 'Không tìm thấy nhân viên trong nhà xe'),
      { status: 404, statusText: 'Not Found' },
    );
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain('Không tìm thấy người dùng trong nhà xe này.');
    expect(fixture.nativeElement.querySelector('a[href="/users"]')).not.toBeNull();
  });
});
