import { RoleName } from "../enums/role-name.enum";

export type UserPayload = {
    userId: string,
    role: RoleName,
}
