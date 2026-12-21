/** Tài khoản do Super Admin tìm hoặc tạo (`/api/v1/super-admin/users`, `SuperAdminUserLookupResponseDTO`). */
export interface SuperAdminUser {
  id: string;
  email: string;
  /** Viết thường chữ n, khác `fullName` của `TenantAdmin`. */
  fullname: string;
  phone: string | null;
  avatarUrl: string | null;
  createdAt: string;
}

/** `SuperAdminCreateUserRequestDTO`. */
export interface CreateUserRequest {
  email: string;
  /** 6–50 ký tự. */
  password: string;
  fullname: string;
  /** Nếu có phải khớp `^(0|\+84)[0-9]{9}$`; để trống thì không gửi. */
  phone?: string;
}

/** Trang kết quả tìm tài khoản, đã đổi từ `Page` của Spring sang dạng giống `PageResponse`. */
export interface UserPage {
  items: SuperAdminUser[];
  pageNumber: number;
  totalElements: number;
  totalPages: number;
  isLast: boolean;
}

/** Cùng mẫu với `SuperAdminCreateUserRequestDTO.phone`. */
export const VN_PHONE_PATTERN = /^(0|\+84)[0-9]{9}$/;
export const PASSWORD_MIN = 6;
export const PASSWORD_MAX = 50;
