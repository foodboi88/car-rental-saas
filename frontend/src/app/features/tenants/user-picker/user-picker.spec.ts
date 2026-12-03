import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SuperAdminUser } from '../../../core/models/user.models';
import { failure } from '../../../core/testing/auth-fixtures';
import { apiOk, springUserPage, superAdminUser } from '../../../core/testing/tenant-fixtures';
import { SUPER_ADMIN_USERS_API } from '../super-admin-user.service';
import { SEARCH_DEBOUNCE_MS, UserPicker } from './user-picker';

const AN = superAdminUser({ id: 'u-an', fullname: 'Nguyễn Văn An', email: 'an@binhan.vn' });
const BINH = superAdminUser({ id: 'u-binh', fullname: 'Trần Thị Bình', email: 'binh@binhan.vn' });

describe('UserPicker', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<UserPicker>;
  let root: HTMLElement;
  let picked: SuperAdminUser[];

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      imports: [UserPicker],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(UserPicker);
    root = fixture.nativeElement as HTMLElement;
    picked = [];
    fixture.componentInstance.picked.subscribe((user) => picked.push(user));
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
  });

  const searchRequests = (): TestRequest[] => http.match((r) => r.url === SUPER_ADMIN_USERS_API && r.method === 'GET');
  const render = () => fixture.detectChanges();
  const resultNames = () => Array.from(root.querySelectorAll('.result-name')).map((name) => name.textContent?.trim());
  const button = (label: string) =>
    Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.includes(label));

  function type(value: string): void {
    const input = root.querySelector<HTMLInputElement>('#user-picker-search')!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  function answerFirstSearch(users: SuperAdminUser[] = [AN, BINH], last = true): void {
    vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS);
    searchRequests()[0].flush(apiOk(springUserPage(users, { last })));
    render();
  }

  it('should_list_accounts_from_an_empty_search_when_opened', () => {
    vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS);

    const [request] = searchRequests();
    expect(request.request.params.has('keyword')).toBe(false);
    request.flush(apiOk(springUserPage([AN, BINH])));
    render();

    expect(resultNames()).toEqual(['Nguyễn Văn An', 'Trần Thị Bình']);
  });

  it('should_send_one_search_after_the_user_stops_typing', () => {
    answerFirstSearch();

    type('a');
    vi.advanceTimersByTime(100);
    type('an');
    vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS);

    const requests = searchRequests();
    expect(requests).toHaveLength(1);
    expect(requests[0].request.params.get('keyword')).toBe('an');
    requests[0].flush(apiOk(springUserPage([AN])));
  });

  it('should_drop_the_answer_of_an_older_search', () => {
    answerFirstSearch();

    type('a');
    vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS);
    const [older] = searchRequests();
    type('an');
    vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS);
    const [newer] = searchRequests();

    expect(older.cancelled).toBe(true);
    newer.flush(apiOk(springUserPage([AN])));
    render();
    expect(resultNames()).toEqual(['Nguyễn Văn An']);
  });

  it('should_hide_accounts_that_are_already_chosen', () => {
    fixture.componentRef.setInput('excludeUserIds', ['u-an']);
    answerFirstSearch();

    expect(resultNames()).toEqual(['Trần Thị Bình']);
  });

  it('should_emit_the_account_when_its_card_is_clicked', () => {
    answerFirstSearch();

    root.querySelector<HTMLButtonElement>('.result')!.click();

    expect(picked).toEqual([AN]);
  });

  it('should_append_the_next_page_when_loading_more', () => {
    answerFirstSearch([AN], false);

    button('Tải thêm')!.click();
    const [next] = searchRequests();
    expect(next.request.params.get('page')).toBe('1');
    next.flush(apiOk(springUserPage([BINH], { number: 1, last: true })));
    render();

    expect(resultNames()).toEqual(['Nguyễn Văn An', 'Trần Thị Bình']);
    expect(button('Tải thêm')).toBeUndefined();
  });

  it('should_clear_old_results_and_cancel_pagination_as_soon_as_the_query_changes', () => {
    answerFirstSearch([AN], false);
    button('Tải thêm')!.click();
    const [oldPage] = searchRequests();

    type('Bình');
    render();

    expect(oldPage.cancelled).toBe(true);
    expect(resultNames()).toEqual([]);
    expect(button('Tải thêm')).toBeUndefined();
    expect(searchRequests()).toHaveLength(0);

    vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS);
    const [newSearch] = searchRequests();
    expect(newSearch.request.params.get('keyword')).toBe('Bình');
    expect(newSearch.request.params.get('page')).toBe('0');
    newSearch.flush(failure('ERR_500', 'Tìm kiếm thất bại'), { status: 500, statusText: 'Server Error' });
    render();

    expect(resultNames()).toEqual([]);
    expect(button('Tải thêm')).toBeUndefined();
  });

  it('should_cancel_Enter_on_inputs_and_preserve_it_on_buttons', () => {
    answerFirstSearch();
    const enter = () => new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });

    expect(root.querySelector('#user-picker-search')!.dispatchEvent(enter())).toBe(false);
    expect(root.querySelector('.result')!.dispatchEvent(enter())).toBe(true);
  });

  it('should_tell_when_nothing_is_found', () => {
    answerFirstSearch([]);

    expect(root.querySelector('.empty')?.textContent).toContain('Không tìm thấy tài khoản');
  });

  describe('tạo tài khoản', () => {
    function fillCreateForm(phone = ''): void {
      button('Tạo tài khoản mới')!.click();
      render();
      const form = fixture.componentInstance.createForm;
      form.setValue({ email: 'moi@binhan.vn', fullname: 'Chủ Mới', phone, password: 'secret1' });
    }

    it('should_create_the_account_emit_it_and_say_it_is_already_saved', () => {
      answerFirstSearch();
      fillCreateForm();

      button('Tạo tài khoản')!.click();
      const request = http.expectOne((r) => r.url === SUPER_ADMIN_USERS_API && r.method === 'POST');
      expect(request.request.body).toEqual({ email: 'moi@binhan.vn', password: 'secret1', fullname: 'Chủ Mới' });
      const created = superAdminUser({ email: 'moi@binhan.vn' });
      request.flush(apiOk(created));
      render();

      expect(picked).toEqual([created]);
      expect(root.querySelector('.alert-success')?.textContent).toContain('kể cả khi bạn chưa lưu nhà xe');
    });

    it('should_show_a_taken_email_under_the_email_field', () => {
      answerFirstSearch();
      fillCreateForm();

      button('Tạo tài khoản')!.click();
      http
        .expectOne((r) => r.url === SUPER_ADMIN_USERS_API && r.method === 'POST')
        .flush(failure('ERR_400', 'Email đã tồn tại trong hệ thống'), { status: 400, statusText: 'Bad Request' });
      render();

      expect(root.querySelector('#new-user-email + .field-error')?.textContent).toContain('Email đã tồn tại');
      expect(picked).toEqual([]);
    });

    it('should_reject_a_phone_number_in_the_wrong_format_before_sending', () => {
      answerFirstSearch();
      fillCreateForm('12345');

      button('Tạo tài khoản')!.click();
      render();

      http.expectNone((r) => r.method === 'POST');
      expect(root.querySelector('#new-user-phone + .field-error')?.textContent).toContain('10 số');
    });
  });
});
