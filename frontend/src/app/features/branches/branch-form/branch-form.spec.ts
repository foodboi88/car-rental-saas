import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';

import { AUTH_API, AuthService } from '../../../core/auth/auth.service';
import { authPayload, success } from '../../../core/testing/auth-fixtures';
import { BRANCHES_API } from '../branch.service';
import { BranchForm } from './branch-form';

describe('BranchForm', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<BranchForm>;

  function open(branchId?: string): BranchForm {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap(branchId ? { branchId } : {}) } } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(BranchForm);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  afterEach(() => http.verify());

  it('rejects a blank name or invalid phone before calling the API', () => {
    const component = open();
    component.form.patchValue({ name: '   ', phone: '123' });
    component.submit();
    expect(component.fieldError('name')).toBeTruthy();
    expect(component.fieldError('phone')).toBeTruthy();
    http.expectNone(BRANCHES_API);
  });

  it('adds a newly created branch to the tenant admin selector using the server response', () => {
    const component = open();
    const auth = TestBed.inject(AuthService);
    auth.login('owner@example.com', 'secret').subscribe();
    http.expectOne(`${AUTH_API}/login`).flush(success(authPayload({
      user: { tenantId: 'tenant-a', roleCode: 'TENANT_ADMIN', assignedBranches: [] },
    })));
    component.form.patchValue({ name: 'Chi nhánh mới' });

    component.submit();
    http.expectOne({ method: 'POST', url: BRANCHES_API }).flush(success({
      id: 'b1', name: 'Chi nhánh Hà Nội', address: null, isActive: true,
    }));

    expect(auth.user()?.assignedBranches).toEqual([{ branchId: 'b1', branchName: 'Chi nhánh Hà Nội', address: null }]);
    expect(TestBed.inject(Router).navigate).toHaveBeenCalledWith(['/branches', 'b1']);
  });

  it('sends the current version and null for contact details cleared in the edit form', () => {
    const component = open('b1');
    http.expectOne(BRANCHES_API + '/b1').flush(success({ id: 'b1', name: 'Chi nhánh', phone: '0912345678', version: 0 }));
    component.form.patchValue({ name: '  Chi nhánh mới ', phone: '' });
    component.submit();
    const request = http.expectOne({ method: 'PUT', url: BRANCHES_API + '/b1' });
    expect(request.request.body).toEqual({ name: 'Chi nhánh mới', address: null, phone: null, email: null, version: 0 });
    request.flush(success({ id: 'b1', version: 1 }));
    expect(TestBed.inject(Router).navigate).toHaveBeenCalledWith(['/branches', 'b1']);
  });

  it('keeps the draft after the server rejects an old version and reloads only on confirmation', () => {
    const component = open('b1');
    const url = BRANCHES_API + '/b1';
    http.expectOne({ method: 'GET', url }).flush(success({ name: 'Tên cũ', version: 1 }));
    component.form.controls.name.setValue('Bản đang sửa');
    component.submit();
    http.expectOne({ method: 'PUT', url }).flush({
      error: { code: 'ERR_400', message: 'Dữ liệu chi nhánh đã bị thay đổi bởi quản trị viên khác. Vui lòng tải lại trang!' },
    }, { status: 400, statusText: 'Bad Request' });
    expect(component.stale()).toBe(true);
    expect(component.form.controls.name.value).toBe('Bản đang sửa');
    http.expectNone({ method: 'GET', url });
    fixture.detectChanges();
    const click = (label: string) => Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>)
      .find((button) => button.textContent?.trim() === label)?.click();
    click('Xem phiên bản mới');
    fixture.detectChanges();
    click('Tải phiên bản mới');
    http.expectOne({ method: 'GET', url }).flush(success({ name: 'Tên từ máy chủ', version: 2 }));
    expect(component.form.controls.name.value).toBe('Tên từ máy chủ');
    expect(component.stale()).toBe(false);
  });

  it('displays the backend validation message next to the field', () => {
    const component = open();
    component.form.controls.name.setValue('Chi nhánh A');
    component.submit();
    http.expectOne({ method: 'POST', url: BRANCHES_API }).flush({
      error: { code: 'VALIDATION_ERROR', message: 'Dữ liệu không hợp lệ' },
      data: { email: 'Email không hợp lệ' },
    }, { status: 400, statusText: 'Bad Request' });
    expect(component.fieldError('email')).toBe('Email không hợp lệ');
    expect(component.errorMessage()).toBeNull();
  });
});
