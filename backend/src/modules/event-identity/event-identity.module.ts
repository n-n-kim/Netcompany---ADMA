import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { EventIdentity } from './entities/event-identity.entity';
import { EventIdentityRepository } from './repositories/event-identity.repository';
import { EventIdentityService } from './services/event-identity.service';
import { EventIdentityController } from './event-identity.controller';

@Module({
  imports: [TypeOrmModule.forFeature([EventIdentity])],
  controllers: [EventIdentityController],
  providers: [
    {
      provide: EventIdentityRepository,
      useFactory: (dataSource: DataSource) =>
        new EventIdentityRepository(EventIdentity, dataSource.createEntityManager()),
      inject: [DataSource],
    },
    EventIdentityService,
  ],
  exports: [EventIdentityRepository, EventIdentityService],
})
export class EventIdentityModule {}

