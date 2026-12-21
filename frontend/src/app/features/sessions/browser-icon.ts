import { Component, input } from '@angular/core';

import { BrowserKind } from './device-info';

/** Logo trình duyệt vẽ đơn giản, màu cố định theo thương hiệu nên không đổi theo giao diện sáng/tối. */
@Component({
  selector: 'app-browser-icon',
  template: `
    <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false" [attr.data-browser]="browser()">
      @switch (browser()) {
        @case ('chrome') {
          <path fill="#ea4335" d="M4.95 13A22 22 0 0 1 43.05 13H24A11 11 0 0 0 14.47 29.5Z" />
          <path fill="#fbbc04" d="M43.05 13A22 22 0 0 1 24 46L33.53 29.5A11 11 0 0 0 24 13Z" />
          <path fill="#34a853" d="M24 46A22 22 0 0 1 4.95 13L14.47 29.5A11 11 0 0 0 33.53 29.5Z" />
          <circle cx="24" cy="24" r="11" fill="#fff" />
          <circle cx="24" cy="24" r="8.8" fill="#1a73e8" />
        }
        @case ('edge') {
          <circle cx="24" cy="24" r="22" fill="#0f6cbd" />
          <path fill="#35c1f1" d="M2.2 21C4 9.5 13 2 24.5 2 37 2 46 11 46 22c0 6.500-5 10.500-11 10.500-4.500 0-7.500-1.800-7.500-4 0-1.600 2-2.400 2-6 0-4.800-4.500-8.500-11-8.500C11 14 4.500 17 2.2 21Z" />
          <path fill="#5fd87a" d="M24.500 2C37 2 46 11 46 22c0 3-1 5.500-3 7.500 1-9-6-19.500-20-19.500-8 0-15 3.500-18.500 8C7.500 8.500 15 2 24.500 2Z" />
          <path fill="#0b4f8a" d="M18.500 20C13 22.500 11 28 12.500 34c2.500 9 13.500 13 24 8-5 4-9 4-12.500 4C12 46 3 37 2.200 26 4 20 10 17.500 18.500 20Z" />
        }
        @case ('firefox') {
          <circle cx="24" cy="24" r="22" fill="#ff7139" />
          <circle cx="24" cy="26" r="12" fill="#7542e5" />
          <path fill="#ffbd4f" d="M24 2c12.200 0 22 9.800 22 22S36.200 46 24 46c9-3 14.500-10 14.500-19 0-7-5-13-12-13 2 2 2.500 4 2.500 5-7-3-13 0-15 3-1-3 0-6 1-8-3 2-5 5-5.500 8C9 12 15 2 24 2Z" />
        }
        @case ('safari') {
          <circle cx="24" cy="24" r="22" fill="#1e9bf0" />
          <circle cx="24" cy="24" r="18" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="1 3.7" />
          <path fill="#ff3b30" d="M36 12 21.500 21.500 26.500 26.500Z" />
          <path fill="#fff" d="M12 36 21.500 21.500 26.500 26.500Z" />
        }
        @case ('opera') {
          <circle cx="24" cy="24" r="22" fill="#ff1b2d" />
          <ellipse cx="24" cy="24" rx="9" ry="14" fill="#fff" />
        }
        @default {
          <g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round">
            <circle cx="24" cy="24" r="20" />
            <path d="M4 24h40M24 4c-11 11-11 29 0 40M24 4c11 11 11 29 0 40" />
          </g>
        }
      }
    </svg>
  `,
  styles: `
    :host {
      display: inline-flex;
      flex: none;
    }
    svg {
      width: 32px;
      height: 32px;
    }
  `,
})
export class BrowserIcon {
  readonly browser = input.required<BrowserKind>();
}
