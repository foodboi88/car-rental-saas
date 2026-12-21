import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { Branch } from '../../core/models/branch.models';
import { success } from '../../core/testing/auth-fixtures';
import { BRANCHES_API, BranchService } from './branch.service';

describe('BranchService', () => {
  let service: BranchService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(BranchService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('maps the Spring page and preserves a false status filter', () => {
    const rows = [{ id: 'branch-1', name: 'Chi nhánh A' }] as Branch[];
    service.list({ keyword: '  An ', isActive: false, page: 1, size: 10 }).subscribe((result) => {
      expect(result).toEqual({ items: rows, pageNumber: 1, pageSize: 10, totalElements: 11, totalPages: 2, isLast: true });
    });

    const request = http.expectOne((req) => req.url === BRANCHES_API && req.method === 'GET');
    expect(request.request.params.get('keyword')).toBe('An');
    expect(request.request.params.get('isActive')).toBe('false');
    expect(request.request.params.get('page')).toBe('1');
    request.flush(success({ content: rows, number: 1, size: 10, totalElements: 11, totalPages: 2, last: true }));
  });

  it('uses PATCH for status and accepts a response without data', () => {
    service.setActive('id', false).subscribe();
    const request = http.expectOne({ method: 'PATCH', url: BRANCHES_API + '/id/status' });
    expect(request.request.body).toEqual({ isActive: false });
    request.flush({ success: true, message: 'Cập nhật thành công' });
  });
});
