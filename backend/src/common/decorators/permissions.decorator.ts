import { SetMetadata } from '@nestjs/common';
import { Permission } from '../permissions/permission.enum';

export const PERMISSIONS = 'PERMISSIONS';
export const Permissions = (...permissions: Permission[]) => SetMetadata(PERMISSIONS, permissions);
