import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { failure, success } from '../../core/testing/auth-fixtures';
import { TenantProfilePage } from './tenant-profile';
import { TENANT_PROFILE_API } from './tenant-profile.service';

describe('TenantProfilePage', () => {
  const tenant = {
    id: 't1', name: 'Nhà xe A', domain: 'a.vn', logoUrl: null, contactEmail: 'a@a.vn', contactPhone: null,
    planTier: 'FREE', isActive: true, createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z',
  };
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const getRequest = () => http.expectOne({ url: TENANT_PROFILE_API, method: 'GET' });

  it('shows the profile and marks missing values', () => {
    const fixture = TestBed.createComponent(TenantProfilePage);
    getRequest().flush(success(tenant));
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent!;
    expect(text).toContain('Nhà xe A');
    expect(text).toContain('a@a.vn');
    expect(text).toContain('Chưa có');
  });

  it('shows the error and loads again on retry', () => {
    const fixture = TestBed.createComponent(TenantProfilePage);
    getRequest().flush(failure('INTERNAL_SERVER_ERROR', 'Lỗi hệ thống'), { status: 500, statusText: 'Error' });
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('[role="alert"]')).not.toBeNull();

    root.querySelector<HTMLButtonElement>('button')!.click();
    getRequest().flush(success(tenant));
    fixture.detectChanges();

    expect(root.textContent).toContain('Nhà xe A');
  });
});
