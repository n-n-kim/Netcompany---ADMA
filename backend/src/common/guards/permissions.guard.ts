import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PERMISSIONS } from '../decorators/permissions.decorator';
import { RoleName } from '../enums/role-name.enum';
import { Permission } from '../permissions/permission.enum';
import { permissionsForRole } from '../permissions/role-permissions';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Permission[]>(PERMISSIONS, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required?.length) return true;
    const role = context.switchToHttp().getRequest().user?.roleName as RoleName | undefined;
    if (!role) return false;
    const granted = new Set(permissionsForRole(role));
    return required.every((permission) => granted.has(permission));
  }
}
