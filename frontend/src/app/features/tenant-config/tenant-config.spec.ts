import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { failure, success } from '../../core/testing/auth-fixtures';
import { TenantConfigPage } from './tenant-config';
import { TENANT_CONFIG_API } from './tenant-config.service';

describe('TenantConfigPage', () => {
  const config = {
    holdTimeoutMinutes: 30, lateHourlyPrice: 100000, defaultCommissionRate: 5, version: 3,
    updatedAt: '2026-12-03T10:00:00Z',
  };
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function open() {
    const fixture = TestBed.createComponent(TenantConfigPage);
    http.expectOne({ url: TENANT_CONFIG_API, method: 'GET' }).flush(success(config));
    fixture.detectChanges();
    const page = fixture.componentInstance;
    const root = fixture.nativeElement as HTMLElement;
    const save = () => {
      page.submit();
      fixture.detectChanges();
    };
    return { fixture, page, root, save };
  }

  const putRequest = () => http.expectOne({ url: TENANT_CONFIG_API, method: 'PUT' });

  it('sends the edited values with the version that was read, then keeps the new version', () => {
    const { page, save } = open();
    page.form.patchValue({ holdTimeoutMinutes: 45, defaultCommissionRate: 7.5 });

    save();
    const request = putRequest();
    expect(request.request.body).toEqual({
      holdTimeoutMinutes: 45, lateHourlyPrice: 100000, defaultCommissionRate: 7.5, version: 3,
    });
    request.flush(success({ ...config, holdTimeoutMinutes: 45, defaultCommissionRate: 7.5, version: 4 }));

    expect(page.current()!.version).toBe(4);
  });

  it('sends nothing when a value is out of range or has the wrong format', () => {
    const { page, root, save } = open();
    page.form.patchValue({ holdTimeoutMinutes: 1.5, lateHourlyPrice: -1, defaultCommissionRate: 100.5 });

    save();

    http.expectNone({ url: TENANT_CONFIG_API, method: 'PUT' });
    expect(root.querySelectorAll('.field-error').length).toBe(3);
  });

  it('blocks saving after a stale version until the config is reloaded', () => {
    const { fixture, page, root, save } = open();
    save();
    putRequest().flush(failure('TENANT_CONFIG_STALE', 'Cấu hình đã được người khác thay đổi'), {
      status: 409, statusText: 'Conflict',
    });
    fixture.detectChanges();

    save();
    http.expectNone({ url: TENANT_CONFIG_API, method: 'PUT' });

    root.querySelector<HTMLButtonElement>('.reload')!.click();
    http.expectOne({ url: TENANT_CONFIG_API, method: 'GET' }).flush(success({ ...config, version: 5 }));
    fixture.detectChanges();

    expect(page.stale()).toBe(false);
    expect(page.current()!.version).toBe(5);
  });
});
