import type { Provider, Type } from '@nestjs/common';
import { DataSource, EntityTarget, ObjectLiteral } from 'typeorm';
import { BaseRepository } from './base.repository';

/** Provider for a custom repository class extending BaseRepository. */
export function repositoryProvider<T extends ObjectLiteral, R extends BaseRepository<T>>(
  repository: Type<R>,
  entity: EntityTarget<T>,
): Provider {
  return {
    provide: repository,
    useFactory: (dataSource: DataSource) => new repository(entity, dataSource.createEntityManager()),
    inject: [DataSource],
  };
}
