import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema.js';

type SqlClient = ReturnType<typeof postgres>;
type DrizzleDb = ReturnType<typeof drizzle<typeof schema>>;

const globalForDb = globalThis as unknown as {
  __castwaveSql?: SqlClient;
  __castwaveDb?: DrizzleDb;
};

export function getSql(): SqlClient {
  if (!globalForDb.__castwaveSql) {
    const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    if (!url) throw new Error('DATABASE_URL is not set');
    globalForDb.__castwaveSql = postgres(url, {
      max: 5,
      idle_timeout: 20,
      max_lifetime: 60 * 30,
      prepare: false,
    });
  }
  return globalForDb.__castwaveSql;
}

export function getDb(): DrizzleDb {
  if (!globalForDb.__castwaveDb) {
    globalForDb.__castwaveDb = drizzle(getSql(), { schema });
  }
  return globalForDb.__castwaveDb;
}

export * from './schema.js';
