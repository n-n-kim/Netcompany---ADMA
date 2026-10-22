import { ItemBreakdownType } from '../../enums/item-breakdown-type.enum';

export class ItemBreakdownResponseDto {
  id: string;
  name: string;
  description: string | null;
  type: ItemBreakdownType;
  sortOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

