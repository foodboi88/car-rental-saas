import { groupPermissions } from './permission-catalog';

describe('groupPermissions', () => {
  it('should_group_permissions_by_feature_in_catalog_order', () => {
    const groups = groupPermissions(['vehicle:read', 'booking:create', 'booking:read']);

    expect(groups.map((group) => group.group)).toEqual(['Đơn thuê', 'Xe']);
    expect(groups[0].items.map((item) => item.code)).toEqual(['booking:read', 'booking:create']);
  });

  it('should_keep_an_unknown_code_in_the_other_group', () => {
    expect(groupPermissions(['wallet:refund'])).toEqual([
      { group: 'Khác', items: [{ code: 'wallet:refund', name: 'wallet:refund', description: 'Chưa có mô tả' }] },
    ]);
  });

  it('should_return_nothing_without_permissions', () => {
    expect(groupPermissions([])).toEqual([]);
  });
});
