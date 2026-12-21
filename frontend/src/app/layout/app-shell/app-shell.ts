import { Component, ElementRef, HostListener, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';

import { ROUTES } from '../../core/auth/auth-routing';
import { AuthService } from '../../core/auth/auth.service';
import { visibleNavItems } from '../../core/navigation/nav-items';
import { NotificationService } from '../../core/notify/notification.service';
import { ThemeService } from '../../core/theme/theme.service';
import { Icon } from '../../shared/icon/icon';
import { RoleLabelPipe } from '../../shared/role-label.pipe';

/**
 * Khung chung cho mọi trang sau đăng nhập: header trên cùng, menu bên trái (cố định từ 1024px,
 * dạng ngăn kéo trên màn nhỏ) và vùng nội dung. Module mới chỉ cần thêm route con.
 */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon, RoleLabelPipe],
  templateUrl: './app-shell.html',
  styleUrl: './app-shell.css',
})
export class AppShell {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly routes = ROUTES;
  protected readonly theme = inject(ThemeService);
  private readonly notifications = inject(NotificationService);

  /** Tab khác đã đổi nhà xe, chi nhánh hoặc tài khoản: tab này bị chặn thao tác cho tới khi đồng bộ. */
  readonly tabMismatch = this.notifications.tabMismatch;
  readonly confirmReload = signal(false);

  readonly user = this.auth.user;
  readonly canChangeBranch = this.auth.canChangeBranch;
  readonly canChangeTenant = this.auth.canChangeTenant;
  readonly navItems = computed(() => visibleNavItems(this.user()));

  readonly navOpen = signal(false);
  readonly menuOpen = signal(false);

  readonly tenantLabel = computed(() =>
    this.auth.isSuperAdmin() ? 'Toàn hệ thống' : (this.user()?.tenantName ?? 'Chưa chọn nhà xe'),
  );
  readonly branchLabel = computed(() => {
    const user = this.user();
    return user?.assignedBranches?.find((branch) => branch.branchId === user.activeBranchId)?.branchName ?? null;
  });
  readonly initials = computed(() => {
    const words = (this.user()?.fullname ?? '').trim().split(/\s+/).filter(Boolean);
    return words
      .slice(-2)
      .map((word) => word[0])
      .join('')
      .toUpperCase();
  });

  constructor() {
    // Chuyển trang xong thì đóng ngăn kéo và menu người dùng.
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.closeAll());
  }

  toggleNav(): void {
    this.menuOpen.set(false);
    this.navOpen.update((open) => !open);
  }

  toggleMenu(): void {
    this.navOpen.set(false);
    this.menuOpen.update((open) => !open);
  }

  closeAll(): void {
    this.navOpen.set(false);
    this.menuOpen.set(false);
  }

  goTo(url: string): void {
    this.closeAll();
    void this.router.navigateByUrl(url);
  }

  /** Tải lại trang để nhận ngữ cảnh mới từ cookie. Dữ liệu form chưa lưu sẽ mất, nên hỏi trước. */
  reloadPage(): void {
    if (!this.confirmReload()) {
      this.confirmReload.set(true);
      return;
    }
    this.reloadWindow();
  }

  /** Bỏ phiên của riêng tab này (không gọi logout để không thu hồi phiên tab khác đang dùng) rồi đăng nhập lại. */
  loginAgain(): void {
    this.auth.clearSession();
    void this.router.navigateByUrl(ROUTES.login);
  }

  /** Tách riêng để test thay được. */
  protected reloadWindow(): void {
    window.location.reload();
  }

  logout(): void {
    this.closeAll();
    this.auth.logout().subscribe((loggedOut) => {
      if (loggedOut) void this.router.navigateByUrl(ROUTES.login);
    });
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.closeAll();
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const userMenu = this.host.nativeElement.querySelector('.user-menu');
    if (this.menuOpen() && userMenu && !userMenu.contains(event.target as Node)) {
      this.menuOpen.set(false);
    }
  }
}
