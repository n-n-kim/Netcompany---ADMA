import { SetMetadata } from "@nestjs/common";
import { RoleName } from "../enums/role-name.enum";

export const ROLES = "ROLES";

export const Roles = (...roles: RoleName[]) => SetMetadata(ROLES, roles);

