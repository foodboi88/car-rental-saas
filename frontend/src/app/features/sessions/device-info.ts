export type BrowserKind = 'chrome' | 'edge' | 'firefox' | 'safari' | 'opera' | 'other';
export type DeviceKind = 'mobile' | 'desktop' | 'unknown';

export interface DeviceInfo {
  browser: BrowserKind;
  kind: DeviceKind;
}

const BROWSERS: Record<string, BrowserKind> = {
  Chrome: 'chrome',
  Edge: 'edge',
  Firefox: 'firefox',
  Safari: 'safari',
  Opera: 'opera',
};
const MOBILE_SYSTEMS = ['iOS', 'Android'];
const DESKTOP_SYSTEMS = ['Windows', 'macOS', 'Linux'];

/** Đọc `deviceName` do backend đặt (`ClientInfoExtractor`): "<trình duyệt> on <hệ điều hành>". */
export function deviceInfo(deviceName: string | null): DeviceInfo {
  const [browser = '', system = ''] = (deviceName ?? '').split(' on ');
  let kind: DeviceKind = 'unknown';
  if (MOBILE_SYSTEMS.includes(system)) kind = 'mobile';
  if (DESKTOP_SYSTEMS.includes(system)) kind = 'desktop';
  return { browser: BROWSERS[browser] ?? 'other', kind };
}
