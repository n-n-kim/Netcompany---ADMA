import { CanActivate, ExecutionContext, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { ROLES } from "../decorators/roles.decorator";
import { RoleName } from "../enums/role-name.enum";

@Injectable()
export class RoleGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}
  
  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<RoleName[]>(ROLES, [
      context.getHandler(),
      context.getClass()
    ]);
    
    if (!requiredRoles || requiredRoles.length === 0) {
      return true; // No specific roles required
    }
    
    const request = context.switchToHttp().getRequest();
    const user = request.user;
    
    if (!user || !user.roleName) {
      return false;
    }

    return requiredRoles.includes(user.roleName);
  }
}

