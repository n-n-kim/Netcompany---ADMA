import { RoleName } from '../enums/role-name.enum';
import { Permission } from './permission.enum';

export const ROLE_PERMISSIONS: Record<RoleName, readonly Permission[]> = {
  [RoleName.SYSTEM_ADMIN]: [
    Permission.USER_READ,
    Permission.USER_MANAGE,
    Permission.SYSTEM_CONFIG_READ,
    Permission.SYSTEM_CONFIG_MANAGE,
  ],
  [RoleName.CHAIRMAN]: [
    Permission.FISCAL_YEAR_MANAGE,
    Permission.PLAN_REVIEW,
    Permission.REPORT_VIEW,
    Permission.REPORT_EXPORT,
    Permission.REPORT_GENERATE,
  ],
  [RoleName.FINANCIAL_CONTROLLER]: [
    Permission.PLAN_REVIEW,
    Permission.EXPENSE_REVIEW,
    Permission.REPORT_VIEW,
    Permission.REPORT_EXPORT,
    Permission.REPORT_GENERATE,
  ],
  [RoleName.CLUB_OWNER]: [
    Permission.PLAN_EDIT,
    Permission.EXPENSE_RECORD,
    Permission.REPORT_VIEW,
    Permission.REPORT_EXPORT,
    Permission.REPORT_GENERATE,
  ],
  [RoleName.CONTRIBUTOR]: [Permission.PLAN_EDIT, Permission.EXPENSE_RECORD, Permission.REPORT_VIEW],
};

export function permissionsForRole(role: RoleName): readonly Permission[] {
  return ROLE_PERMISSIONS[role] ?? [];
}
