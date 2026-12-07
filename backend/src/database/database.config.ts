import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { InitialSchema1765100000000 } from './migrations/1765100000000-InitialSchema';

const isTestEnvironment = process.env.NODE_ENV === 'test';

export const databaseConfig: TypeOrmModuleOptions = {
  type: 'better-sqlite3',
  database: isTestEnvironment
    ? ':memory:'
    : process.env.DATABASE_PATH || 'pawcarehub.sqlite',
  autoLoadEntities: true,
  // Never rely on synchronize:true outside in-memory tests; manage schema via migrations.
  synchronize: isTestEnvironment,
  migrations: [InitialSchema1765100000000],
  migrationsRun: !isTestEnvironment,
};
