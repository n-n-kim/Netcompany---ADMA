import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { repositoryProvider } from 'src/common/repository/repository.provider';
import { Item } from '../item/entities/item.entity';
import { ItemCategory } from './entities/item-category.entity';
import { ItemCategoryController } from './item-category.controller';
import { ItemCategoryRepository } from './repositories/item-category.repository';
import { ItemCategoryService } from './services/item-category.service';

@Module({
  imports: [TypeOrmModule.forFeature([ItemCategory, Item])],
  controllers: [ItemCategoryController],
  providers: [repositoryProvider(ItemCategoryRepository, ItemCategory), ItemCategoryService],
})
export class ItemCategoryModule {}
