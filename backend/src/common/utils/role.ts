import { RoleName } from "../enums/role-name.enum";
import { UserPayload } from "../types/user-payload";

export function isApprover(currentUser: UserPayload): boolean {
    return currentUser.roleName === RoleName.CHAIRMAN;
}

export function isInClub(currentUser: UserPayload): boolean {
    return currentUser.roleName === RoleName.CLUB_OWNER || currentUser.roleName === RoleName.CONTRIBUTOR;
}