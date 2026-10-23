import { ItemResponse } from 'src/common/dto/response/item-response';
import { ClubStatus } from '../../enums/club-status.enum';

export class ClubItemResponseDto extends ItemResponse {
  name: string;

  status: ClubStatus;
}

