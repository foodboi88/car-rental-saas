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

  const member = (overrides: object = {}) => ({
    id: 'u1', fullname: 'Nguyễn An', email: 'an@example.com', isActive: true,
    role: { code: 'STAFF', name: 'Nhân viên', id: 'r1' }, assignedBranches: [], ...overrides,
  });

  function open(user: object) {
    const fixture = TestBed.createComponent(UserDetail);
    http.expectOne({ url, method: 'GET' }).flush(success(user));
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const click = (selector: string) => {
      root.querySelector<HTMLButtonElement>(selector)!.click();
      fixture.detectChanges();
    };
    return { fixture, root, click };
  }

  const statusRequest = () => http.expectOne({ url: url + '/status', method: 'PATCH' });

  it('locks the account only after confirmation', () => {
    const { fixture, root, click } = open(member());

    click('.status-toggle');
    http.expectNone({ url: url + '/status', method: 'PATCH' });
    click('.status-confirm');
    const request = statusRequest();
    expect(request.request.body).toEqual({ isActive: false });
    request.flush(success(null));
    fixture.detectChanges();

    expect(root.textContent).toContain('Đã khóa');
    expect(root.querySelector('.status-toggle')!.textContent).toContain('Mở khóa');
  });

  it('unlocks a locked account', () => {
    const { click } = open(member({ isActive: false }));

    click('.status-toggle');
    click('.status-confirm');
    const request = statusRequest();

    expect(request.request.body).toEqual({ isActive: true });
    request.flush(success(null));
  });

  it('sends nothing when the confirmation is cancelled', () => {
    const { root, click } = open(member());

    click('.status-toggle');
    click('.status-cancel');

    http.expectNone({ url: url + '/status', method: 'PATCH' });
    expect(root.querySelector('.confirm')).toBeNull();
  });

  it('keeps the current status and explains the generic refusal', () => {
    const { fixture, root, click } = open(member());

    click('.status-toggle');
    click('.status-confirm');
    statusRequest().flush(failure('ERR_400', 'Dữ liệu yêu cầu không hợp lệ'), { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();

    expect(root.querySelector('[role="alert"]')!.textContent).toContain('nhiều nhà xe');
    expect(root.querySelector('.status-toggle')!.textContent).toContain('Khóa tài khoản');
  });

  it('offers no status change for a tenant owner', () => {
    const { root } = open(member({ role: { code: 'TENANT_ADMIN', name: 'Chủ nhà xe', id: 'r0' } }));

    expect(root.querySelector('.status-toggle')).toBeNull();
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
