import { UserRole } from "../enums/user-role";

export type UserPayload = {
    userId: string,
    role: UserRole,
}
