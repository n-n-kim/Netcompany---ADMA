import { ItemResponse } from 'src/common/dto/response/item-response';
import { RoleName } from 'src/common/enums/role-name.enum';

export class UserItemResponseDto extends ItemResponse {
  name: string;

  email: string;

  roleName: RoleName;

  clubId: string | null;

  clubName: string | null;

  isActive: boolean;

  googleLinked: boolean;
}

