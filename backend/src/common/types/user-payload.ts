import { RoleName } from '../enums/role-name.enum';

export type UserPayload = {
  userId: string;
  email: string;
  roleName: RoleName;
  /** clubId của user; null nếu user không thuộc club nào */
  clubId: string | null;
  sessionId?: string;
  type?: 'access' | 'refresh';
};
