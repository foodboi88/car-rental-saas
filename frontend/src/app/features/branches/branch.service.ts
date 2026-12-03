import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';

import { ApiSuccess, PageResponse } from '../../core/models/api.models';
import { Branch, BranchListQuery, CreateBranchRequest, UpdateBranchRequest } from '../../core/models/branch.models';

export const BRANCHES_API = '/api/v1/branches';

interface BranchPage {
  content: Branch[];
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

@Injectable({ providedIn: 'root' })
export class BranchService {
  private readonly http = inject(HttpClient);

  list({ page, size, keyword, isActive }: BranchListQuery) {
    let params = new HttpParams().set('page', page).set('size', size);
    const search = keyword.trim();
    if (search) params = params.set('keyword', search);
    if (isActive !== null) params = params.set('isActive', isActive);

    return this.http.get<ApiSuccess<BranchPage>>(BRANCHES_API, { params }).pipe(
      map(({ data }): PageResponse<Branch> => ({
        items: data.content,
        pageNumber: data.number,
        pageSize: data.size,
        totalElements: data.totalElements,
        totalPages: data.totalPages,
        isLast: data.last,
      })),
    );
  }

  get(id: string) {
    return this.http.get<ApiSuccess<Branch>>(this.url(id)).pipe(map(({ data }) => data));
  }

  create(body: CreateBranchRequest) {
    return this.http.post<ApiSuccess<Branch>>(BRANCHES_API, body).pipe(map(({ data }) => data));
  }

  update(id: string, body: UpdateBranchRequest) {
    return this.http.put<ApiSuccess<Branch>>(this.url(id), body).pipe(map(({ data }) => data));
  }

  setActive(id: string, isActive: boolean) {
    return this.http.patch<void>(this.url(id) + '/status', { isActive });
  }

  remove(id: string) {
    return this.http.delete<void>(this.url(id));
  }

  private url(id: string): string {
    return BRANCHES_API + '/' + encodeURIComponent(id);
  }
}
