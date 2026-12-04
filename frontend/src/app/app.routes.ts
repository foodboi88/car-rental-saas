import { Routes } from '@angular/router';

import { guestGuard, homeGuard, manageBranchesGuard, selectBranchGuard, selectTenantGuard, superAdminGuard, tenantOwnerGuard, viewTenantUsersGuard } from './core/auth/auth.guards';

export const routes: Routes = [
  // Màn trước đăng nhập: thẻ nằm giữa màn hình, không có khung ứng dụng.
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/login/login').then((m) => m.Login),
  },
  {
    path: 'select-tenant',
    canActivate: [selectTenantGuard],
    loadComponent: () => import('./features/select-tenant/select-tenant').then((m) => m.SelectTenant),
  },
  {
    path: 'select-branch',
    canActivate: [selectBranchGuard],
    loadComponent: () => import('./features/select-branch/select-branch').then((m) => m.SelectBranch),
  },
  // Các trang sau đăng nhập nằm trong khung chung (header + menu). Module mới: thêm route con ở đây
  // và một dòng trong core/navigation/nav-items.ts.
  {
    path: '',
    canActivate: [homeGuard],
    loadComponent: () => import('./layout/app-shell/app-shell').then((m) => m.AppShell),
    children: [
      { path: 'home', loadComponent: () => import('./features/home/home').then((m) => m.Home) },
      { path: 'sessions', loadComponent: () => import('./features/sessions/sessions').then((m) => m.Sessions) },
      {
        path: 'tenant-profile',
        canActivate: [tenantOwnerGuard],
        loadComponent: () => import('./features/tenant-profile/tenant-profile').then((m) => m.TenantProfilePage),
      },
      {
        path: 'tenant-config',
        canActivate: [tenantOwnerGuard],
        loadComponent: () => import('./features/tenant-config/tenant-config').then((m) => m.TenantConfigPage),
      },
      {
        path: 'tenants',
        canActivate: [superAdminGuard],
        children: [
          { path: '', loadComponent: () => import('./features/tenants/tenant-list/tenant-list').then((m) => m.TenantList) },
          { path: 'new', loadComponent: () => import('./features/tenants/tenant-form/tenant-form').then((m) => m.TenantForm) },
          {
            path: ':tenantId',
            loadComponent: () => import('./features/tenants/tenant-detail/tenant-detail').then((m) => m.TenantDetail),
          },
          {
            path: ':tenantId/edit',
            loadComponent: () => import('./features/tenants/tenant-form/tenant-form').then((m) => m.TenantForm),
          },
        ],
      },
      {
        path: 'branches',
        canActivate: [manageBranchesGuard],
        children: [
          { path: '', loadComponent: () => import('./features/branches/branch-list/branch-list').then((m) => m.BranchList) },
          { path: 'new', loadComponent: () => import('./features/branches/branch-form/branch-form').then((m) => m.BranchForm) },
          {
            path: ':branchId/edit',
            loadComponent: () => import('./features/branches/branch-form/branch-form').then((m) => m.BranchForm),
          },
          {
            path: ':branchId',
            loadComponent: () => import('./features/branches/branch-detail/branch-detail').then((m) => m.BranchDetail),
          },
        ],
      },
      {
        path: 'users',
        canActivate: [viewTenantUsersGuard],
        children: [
          { path: '', loadComponent: () => import('./features/users/user-list/user-list').then((m) => m.UserList) },
          { path: 'new', loadComponent: () => import('./features/users/user-form/user-form').then((m) => m.UserForm) },
          {
            path: ':userId/edit',
            loadComponent: () => import('./features/users/user-form/user-form').then((m) => m.UserForm),
          },
          {
            path: ':userId',
            loadComponent: () => import('./features/users/user-detail/user-detail').then((m) => m.UserDetail),
          },
        ],
      },
      { path: '', pathMatch: 'full', redirectTo: 'home' },
    ],
  },
  { path: '**', redirectTo: 'home' },
];
