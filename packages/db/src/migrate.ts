import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import postgres from 'postgres';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const schemaSqlPath = path.resolve(__dirname, '../../../replica/schema.sql');
const schemaAddonSqlPath = path.resolve(__dirname, '../schema_addon.sql');

async function main() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) throw new Error('DATABASE_URL is not set');

  const sql = postgres(url, { max: 1 });
  try {
    const existing = await sql`
      select to_regclass('public.plans') as plans_table,
             to_regclass('public.hosted_videos') as hosted_videos_table
    `;
    if (!existing[0]?.plans_table) {
      const ddl = fs.readFileSync(schemaSqlPath, 'utf8');
      await sql.unsafe(ddl);
      console.log('Applied replica/schema.sql successfully.');
    } else {
      console.log('Base schema already initialized.');
    }

    if (!existing[0]?.hosted_videos_table) {
      const addonDdl = fs.readFileSync(schemaAddonSqlPath, 'utf8');
      await sql.unsafe(addonDdl);
      console.log('Applied schema_addon.sql (18 add-on tables) successfully.');
    } else {
      console.log('Add-on schema already initialized.');
    }

    await sql.unsafe(`
      alter table users add column if not exists google_id text unique;
      alter table users add column if not exists password_hash text;
    `);
    console.log('Verified auth columns on users table.');
  } finally {
    await sql.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
