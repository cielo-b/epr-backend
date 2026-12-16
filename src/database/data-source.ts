import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { ENTITIES, MIGRATIONS } from './entities';

/**
 * Used by the TypeORM command line (package.json "migration:*" scripts).
 * The app builds its own connection in AppModule with the same entities.
 */
export default new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  entities: ENTITIES,
  migrations: [MIGRATIONS],
  migrationsTableName: 'migrations',
});
