import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import postgres from 'postgres';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const schemaSqlPath = path.resolve(__dirname, '../../../replica/schema.sql');

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');

  const sql = postgres(url, { max: 1 });
  try {
    const existing = await sql`
      select to_regclass('public.plans') as plans_table
    `;
    if (existing[0]?.plans_table) {
      console.log('Database schema already initialized.');
      return;
    }

    const ddl = fs.readFileSync(schemaSqlPath, 'utf8');
    await sql.unsafe(ddl);
    console.log('Applied replica/schema.sql successfully.');
  } finally {
    await sql.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
