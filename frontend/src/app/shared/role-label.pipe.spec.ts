import { RoleLabelPipe } from './role-label.pipe';

describe('RoleLabelPipe', () => {
  const pipe = new RoleLabelPipe();

  it('shows the short label of a default role instead of the server name', () => {
    expect(pipe.transform('STAFF', 'Nhân viên nghiệp vụ')).toBe('Nhân viên');
    expect(pipe.transform('SALE', 'Chuyên viên kinh doanh')).toBe('Sale');
  });

  it('keeps the server name of a role it does not know', () => {
    expect(pipe.transform('DRIVER', 'Tài xế')).toBe('Tài xế');
  });

  it('falls back to the code when there is no name', () => {
    expect(pipe.transform('DRIVER')).toBe('DRIVER');
  });

  it('shows nothing when there is no role', () => {
    expect(pipe.transform(null)).toBe('');
  });
});
