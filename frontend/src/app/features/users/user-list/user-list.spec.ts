import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { success } from '../../../core/testing/auth-fixtures';
import { TENANT_USERS_API } from '../tenant-user.service';
import { UserList } from './user-list';

describe('UserList', () => {
  it('resets pagination and cancels older requests when the filters change', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(UserList);
    const list = fixture.componentInstance;
    const initial = http.expectOne((request) => request.url === TENANT_USERS_API && request.params.get('page') === '0');
    expect(initial.request.params.has('isActive')).toBe(false);
    list.load(1);
    expect(initial.cancelled).toBe(true);
    const older = http.expectOne((request) => request.params.get('page') === '1');
    list.keyword.set('  an@example.com  ');
    list.status.set('locked');
    list.search();
    expect(older.cancelled).toBe(true);

    const search = http.expectOne((request) => request.url === TENANT_USERS_API && request.method === 'GET');
    expect(search.request.params.get('keyword')).toBe('an@example.com');
    expect(search.request.params.get('isActive')).toBe('false');
    expect(search.request.params.get('page')).toBe('0');
    search.flush(success({
      content: [{ id: 'u1', fullname: 'Nguyễn An', roleName: 'Nhân viên', isActive: false, assignedBranchCount: 1 }],
      number: 0, size: 10, totalElements: 1, totalPages: 1, last: true,
    }));
    fixture.detectChanges();

    expect(list.result()?.isLast).toBe(true);
    expect(list.result()?.pageSize).toBe(10);
    expect(fixture.nativeElement.textContent).toContain('Nguyễn An');
    expect(fixture.nativeElement.querySelector('a[href="/users/u1"]')).not.toBeNull();
    http.verify();
  });
});
