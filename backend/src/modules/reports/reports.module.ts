import { Module } from '@nestjs/common';
import { UserModule } from '../user/user.module';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';

@Module({
  imports: [UserModule],
  controllers: [ReportsController],
  providers: [ReportsService],
})
export class ReportsModule {}

