import { deviceInfo } from './device-info';

describe('deviceInfo', () => {
  it('reads the browser and a desktop system', () => {
    expect(deviceInfo('Edge on Windows')).toEqual({ browser: 'edge', kind: 'desktop' });
  });

  it('treats iOS as a mobile device', () => {
    expect(deviceInfo('Safari on iOS')).toEqual({ browser: 'safari', kind: 'mobile' });
  });

  it('treats Android as a mobile device', () => {
    expect(deviceInfo('Chrome on Android')).toEqual({ browser: 'chrome', kind: 'mobile' });
  });

  it('keeps an unrecognised client generic', () => {
    expect(deviceInfo('Postman')).toEqual({ browser: 'other', kind: 'unknown' });
  });

  it('handles a session without a device name', () => {
    expect(deviceInfo(null)).toEqual({ browser: 'other', kind: 'unknown' });
  });
});
