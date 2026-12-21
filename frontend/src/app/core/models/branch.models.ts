export const BRANCH_MANAGE_PERMISSION = 'branch:manage';

/** Backend chưa có mã riêng cho hạn mức chi nhánh, chỉ trả thông báo chung của `ERR_400`. */
const GENERIC_BAD_REQUEST = 'Dữ liệu yêu cầu không hợp lệ';

export function branchQuotaHint(code: string, message: string): string {
  if (code !== 'ERR_400' || message !== GENERIC_BAD_REQUEST) return message;
  return `${message}. Có thể nhà xe đã đủ số chi nhánh hoạt động của gói (gói FREE: 1 chi nhánh).`;
}

export interface Branch {
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  isActive: boolean;
  vehicleCount: number;
  createdAt: string | null;
  updatedAt: string | null;
  version: number;
}

export interface BranchListQuery {
  page: number;
  size: number;
  keyword: string;
  isActive: boolean | null;
}

export interface CreateBranchRequest {
  name: string;
  address: string | null;
  phone: string | null;
  email: string | null;
}

export interface UpdateBranchRequest extends CreateBranchRequest {
  version: number;
}
