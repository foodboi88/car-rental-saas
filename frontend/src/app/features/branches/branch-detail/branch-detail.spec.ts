import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';

import { AUTH_API, AuthService } from '../../../core/auth/auth.service';
import { BranchSummary } from '../../../core/models/auth.models';
import { authPayload, BRANCH_2, success } from '../../../core/testing/auth-fixtures';
import { BRANCHES_API } from '../branch.service';
import { BranchDetail } from './branch-detail';

describe('BranchDetail', () => {
  const url = BRANCHES_API + '/b1';
  const branch = { id: 'b1', name: 'Chi nhánh Hà Nội', address: null, isActive: true };
  let http: HttpTestingController;
  let fixture: ComponentFixture<BranchDetail>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ branchId: 'b1' }) } } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(BranchDetail);
    http.expectOne({ method: 'GET', url }).flush(success(branch));
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  function click(label: string): void {
    const buttons: NodeListOf<HTMLButtonElement> = fixture.nativeElement.querySelectorAll('button');
    const button = Array.from(buttons).find((item) => item.textContent?.trim() === label);
    expect(button).toBeDefined();
    button?.click();
    fixture.detectChanges();
  }

  function selectCurrentBranch(others: BranchSummary[] = []): AuthService {
    const auth = TestBed.inject(AuthService);
    auth.login('owner@example.com', 'secret').subscribe();
    http.expectOne(`${AUTH_API}/login`).flush(success(authPayload({
      user: {
        tenantId: 'tenant-a', roleCode: 'TENANT_ADMIN', activeBranchId: branch.id,
        assignedBranches: [{ branchId: branch.id, branchName: branch.name, address: null }, ...others],
      },
    })));
    return auth;
  }

  it('asks before deleting, then reloads the row as inactive', () => {
    click('Xóa chi nhánh');
    http.expectNone({ method: 'DELETE', url });
    expect(fixture.nativeElement.textContent).toContain('Chi nhánh vẫn còn trong danh sách.');
    click('Xác nhận');
    http.expectOne({ method: 'DELETE', url }).flush({ success: true });
    http.expectOne({ method: 'GET', url }).flush(success({ ...branch, isActive: false }));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Ngừng hoạt động');
    expect(fixture.nativeElement.textContent).not.toContain('Xóa chi nhánh');
  });

  it('keeps the branch active and displays the server error if a booking blocks pausing', () => {
    click('Tạm ngưng');
    click('Xác nhận');
    const message = 'Không thể tạm ngưng chi nhánh đang có đơn thuê xe chưa hoàn tất';
    http.expectOne({ method: 'PATCH', url: url + '/status' }).flush(
      { error: { code: 'ERR_400', message } }, { status: 400, statusText: 'Bad Request' },
    );
    fixture.detectChanges();
    expect(fixture.componentInstance.detail()?.isActive).toBe(true);
    expect(fixture.nativeElement.textContent).toContain(message);
  });

  it('offers another branch after pausing the selected one even if detail reload fails', () => {
    const auth = selectCurrentBranch([BRANCH_2]);
    click('Tạm ngưng');
    click('Xác nhận');
    http.expectOne({ method: 'PATCH', url: url + '/status' }).flush(null);
    http.expectOne({ method: 'GET', url }).flush(null, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(auth.user()?.assignedBranches).toEqual([BRANCH_2]);
    expect(fixture.nativeElement.querySelector('a[href="/select-branch"]')?.textContent).toContain('Chọn chi nhánh khác');
  });

  it('reselects the current tenant when the selected branch was the last available branch', () => {
    const auth = selectCurrentBranch();
    const router = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    click('Xóa chi nhánh');
    click('Xác nhận');
    http.expectOne({ method: 'DELETE', url }).flush(null);
    http.expectOne({ method: 'GET', url }).flush(success({ ...branch, isActive: false }));
    fixture.detectChanges();

    click('Tiếp tục ở cấp nhà xe');
    const request = http.expectOne(`${AUTH_API}/select-tenant`);
    expect(request.request.body).toEqual({ tenantId: 'tenant-a' });
    request.flush(success(authPayload({ user: { tenantId: 'tenant-a', assignedBranches: [] } })));
    expect(auth.user()?.activeBranchId).toBeNull();
    expect(router).toHaveBeenCalledWith('/home');
  });

  it('returns a reactivated branch to the tenant admin selector with current details', () => {
    const auth = selectCurrentBranch();
    const component = fixture.componentInstance;
    component.load();
    http.expectOne({ method: 'GET', url }).flush(success({ ...branch, isActive: false }));
    fixture.detectChanges();

    click('Kích hoạt');
    click('Xác nhận');
    http.expectOne({ method: 'PATCH', url: url + '/status' }).flush(null);
    http.expectOne({ method: 'GET', url }).flush(success({ ...branch, name: 'Tên mới từ máy chủ' }));

    expect(auth.user()?.assignedBranches).toEqual([{ branchId: branch.id, branchName: 'Tên mới từ máy chủ', address: null }]);
  });
});
