/** Cấu trúc bọc chung của mọi phản hồi backend (`ApiResponse`). */

export interface ApiSuccess<T> {
  success: true;
  data: T;
  /** `ApiResponse.success(data)` không kèm thông báo, ví dụ `GET /api/v1/auth/sessions`. */
  message?: string;
  timestamp: string;
}

export interface ApiFailure {
  success: false;
  error: { code: string; message: string };
  /** Với VALIDATION_ERROR: tên trường -> thông báo. */
  data?: Record<string, string>;
  timestamp: string;
}

/** `PageResponse<T>` của backend (`common/dto/PageResponse.java`). */
export interface PageResponse<T> {
  items: T[];
  /** Bắt đầu từ 0. */
  pageNumber: number;
  pageSize: number;
  totalElements: number;
  totalPages: number;
  isLast: boolean;
}
