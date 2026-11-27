import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { RoleName } from '../enums/role-name.enum';
import { Permission } from './permission.enum';
import { permissionsForRole } from './role-permissions';

describe('role permission matrix', () => {
  it('keeps user administration exclusive to the system administrator', () => {
    assert.equal(permissionsForRole(RoleName.SYSTEM_ADMIN).includes(Permission.USER_MANAGE), true);
    for (const role of [RoleName.CHAIRMAN, RoleName.FINANCIAL_CONTROLLER, RoleName.CLUB_OWNER, RoleName.CONTRIBUTOR]) {
      assert.equal(permissionsForRole(role).includes(Permission.USER_MANAGE), false);
    }
  });

  it('does not allow contributors to export or generate reports', () => {
    const contributor = permissionsForRole(RoleName.CONTRIBUTOR);
    assert.equal(contributor.includes(Permission.REPORT_VIEW), true);
    assert.equal(contributor.includes(Permission.REPORT_EXPORT), false);
    assert.equal(contributor.includes(Permission.REPORT_GENERATE), false);
  });

  it('separates expense recording from financial review', () => {
    assert.equal(permissionsForRole(RoleName.CLUB_OWNER).includes(Permission.EXPENSE_RECORD), true);
    assert.equal(permissionsForRole(RoleName.FINANCIAL_CONTROLLER).includes(Permission.EXPENSE_REVIEW), true);
    assert.equal(permissionsForRole(RoleName.CLUB_OWNER).includes(Permission.EXPENSE_REVIEW), false);
  });
});
