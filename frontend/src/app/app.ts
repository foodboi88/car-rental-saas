import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { ThemeService } from './core/theme/theme.service';
import { ToastHost } from './shared/toast-host/toast-host';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, ToastHost],
  template: '<router-outlet /><app-toast-host />',
})
export class App {
  // Tạo sớm để giao diện sáng/tối được áp dụng ngay từ màn đăng nhập.
  constructor() {
    inject(ThemeService);
  }
}
