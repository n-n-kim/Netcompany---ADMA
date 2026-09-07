import { SetMetadata } from "@nestjs/common";
import { UserRole } from "../enums/user-role";

export const ROLES = "ROLES";

export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES, roles);
