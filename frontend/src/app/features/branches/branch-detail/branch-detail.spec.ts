import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';

import { success } from '../../../core/testing/auth-fixtures';
import { BRANCHES_API } from '../branch.service';
import { BranchDetail } from './branch-detail';

describe('BranchDetail', () => {
  const url = BRANCHES_API + '/b1';
  const branch = { id: 'b1', name: 'Chi nhánh Hà Nội', isActive: true };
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
});
