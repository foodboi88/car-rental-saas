import { BranchSummary } from './auth.models';

export const ACCOUNT_MANAGE_PERMISSION = 'account:manage';

export interface TenantUserSummary {
  id: string;
  fullname: string;
  phone: string | null;
  roleName: string | null;
  roleCode: string | null;
  isActive: boolean;
  assignedBranchCount: number;
}

export interface TenantUserDetail {
  id: string;
  fullname: string;
  email: string;
  phone: string | null;
  isActive: boolean;
  role: { id: string; name: string; code: string };
  assignedBranches: BranchSummary[];
  joinedAt: string | null;
  lastLoginAt: string | null;
}

export interface TenantUserQuery {
  page: number;
  size: number;
  keyword: string;
  isActive: boolean | null;
}
