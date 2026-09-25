import { ItemResponse } from 'src/common/dto/response/item-response';
import { UserRole } from '../../enums/user-role.enum';
import { RoleName } from 'src/common/enums/role-name.enum';

export class UserItemResponseDto extends ItemResponse {
  name: string;

  email: string;

  role: UserRole;

  roleName: RoleName;

  clubId: string | null;
}
