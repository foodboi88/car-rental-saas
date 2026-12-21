import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { ROUTES } from '../../../core/auth/auth-routing';
import { authInterceptor } from '../../../core/auth/auth.interceptor';
import { AUTH_API, AuthService } from '../../../core/auth/auth.service';
import { authPayload, failure, success } from '../../../core/testing/auth-fixtures';
import { BRANCHES_API } from '../branch.service';
import { BranchList } from './branch-list';

describe('BranchList', () => {
  it('cancels the older result and resets to page zero after searching', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(BranchList);
    const list = fixture.componentInstance;
    fixture.detectChanges();
    const initial = http.expectOne((req) => req.url === BRANCHES_API);
    expect(initial.request.params.has('keyword')).toBe(false);
    expect(initial.request.params.has('isActive')).toBe(false);

    list.goTo(1);
    expect(initial.cancelled).toBe(true);
    const oldPage = http.expectOne((req) => req.params.get('page') === '1');

    list.keyword.set('  Tây ');
    list.search();
    expect(oldPage.cancelled).toBe(true);
    const current = http.expectOne((req) => req.params.get('keyword') === 'Tây' && req.params.get('page') === '0');
    current.flush(success({
      content: [{ id: 'b1', name: 'Tây Hồ', isActive: true, vehicleCount: 2 }],
      number: 0, size: 10, totalElements: 1, totalPages: 1, last: true,
    }));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Tây Hồ');
    expect(fixture.nativeElement.textContent).toContain('2 xe');
    http.verify();
  });

  it('returns to tenant selection when the current tenant is locked', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting(), provideRouter([])],
    });
    const http = TestBed.inject(HttpTestingController);
    const auth = TestBed.inject(AuthService);
    const router = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    auth.login('owner@example.com', 'secret').subscribe();
    http.expectOne(AUTH_API + '/login').flush(success(authPayload({
      user: { tenantId: 'tenant-a', permissions: ['branch:manage'] },
    })));

    TestBed.createComponent(BranchList).detectChanges();
    const request = http.expectOne((req) => req.url === BRANCHES_API);
    expect(request.request.headers.get('X-Tenant-Id')).toBe('tenant-a');
    request.flush(failure('TENANT_ACCESS_DENIED', 'Nhà xe đã bị khóa'), { status: 403, statusText: 'Forbidden' });

    expect(router).toHaveBeenCalledWith(ROUTES.selectTenant);
    expect(auth.session()).not.toBeNull();
    http.verify();
  });
});
