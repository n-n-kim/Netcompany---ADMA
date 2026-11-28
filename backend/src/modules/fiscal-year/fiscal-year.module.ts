import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { repositoryProvider } from 'src/common/repository/repository.provider';
import { FiscalYear } from './entities/fiscal-year.entity';
import { FiscalYearController } from './fiscal-year.controller';
import { FiscalYearRepository } from './repositories/fiscal-year.repository';
import { FiscalYearService } from './services/fiscal-year.service';

@Module({
  imports: [TypeOrmModule.forFeature([FiscalYear])],
  controllers: [FiscalYearController],
  providers: [repositoryProvider(FiscalYearRepository, FiscalYear), FiscalYearService],
  exports: [FiscalYearService],
})
export class FiscalYearModule {}
