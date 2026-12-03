export const BRANCH_MANAGE_PERMISSION = 'branch:manage';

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
