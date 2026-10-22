import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { ItemBreakdown } from './entities/item-breakdown.entity';
import { ItemBreakdownRepository } from './repositories/item-breakdown.repository';
import { ItemBreakdownService } from './services/item-breakdown.service';
import { ItemBreakdownController } from './item-breakdown.controller';

@Module({
  imports: [TypeOrmModule.forFeature([ItemBreakdown])],
  controllers: [ItemBreakdownController],
  providers: [
    {
      provide: ItemBreakdownRepository,
      useFactory: (dataSource: DataSource) =>
        new ItemBreakdownRepository(ItemBreakdown, dataSource.createEntityManager()),
      inject: [DataSource],
    },
    ItemBreakdownService,
  ],
  exports: [ItemBreakdownRepository, ItemBreakdownService],
})
export class ItemBreakdownModule {}

