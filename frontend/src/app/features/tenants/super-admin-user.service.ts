import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { ApiSuccess } from '../../core/models/api.models';
import { CreateUserRequest, SuperAdminUser, UserPage } from '../../core/models/user.models';

export const SUPER_ADMIN_USERS_API = '/api/v1/super-admin/users';

/** `Page` gốc của Spring mà API này trả về (khác `PageResponse` của các API khác). */
interface SpringPage<T> {
  content: T[];
  number: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

/** Tìm và tạo tài khoản cho Super Admin (module tài khoản, dùng ở màn nhà xe để chọn chủ). */
@Injectable({ providedIn: 'root' })
export class SuperAdminUserService {
  private readonly http = inject(HttpClient);

  /** Tìm theo họ tên, email hoặc số điện thoại. Backend đã loại tài khoản bị khóa và Super Admin. */
  search(keyword: string, page: number, size: number): Observable<UserPage> {
    let params = new HttpParams().set('page', page).set('size', size);
    const trimmed = keyword.trim();
    if (trimmed) params = params.set('keyword', trimmed);
    return this.http.get<ApiSuccess<SpringPage<SuperAdminUser>>>(SUPER_ADMIN_USERS_API, { params }).pipe(
      map(({ data }) => ({
        items: data.content,
        pageNumber: data.number,
        totalElements: data.totalElements,
        totalPages: data.totalPages,
        isLast: data.last,
      })),
    );
  }

  /** Tạo tài khoản đang hoạt động, chưa thuộc nhà xe nào. Email đã có thì backend trả `400 ERR_400`. */
  create(request: CreateUserRequest): Observable<SuperAdminUser> {
    const phone = request.phone?.trim();
    const body: CreateUserRequest = {
      email: request.email.trim(),
      password: request.password,
      fullname: request.fullname.trim(),
      ...(phone ? { phone } : {}),
    };
    return this.http.post<ApiSuccess<SuperAdminUser>>(SUPER_ADMIN_USERS_API, body).pipe(map((response) => response.data));
  }
}
