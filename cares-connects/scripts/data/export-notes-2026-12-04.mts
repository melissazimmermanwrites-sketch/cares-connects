/**
 * Read-only export (2026-12-04): prints every active listing's public text fields as JSON lines,
 * so staff-facing notes can be rewritten for the public. Changes nothing, with or without --apply.
 *   npm run data -- scripts/data/export-notes-2026-12-04.mts
 */
import { eq } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { resources } from '../../src/server/db/schema';

console.log(`Read-only export from ${describeTarget(DATABASE_URL)}`);
const rows = await db
  .select({
    id: resources.id,
    name: resources.name,
    services: resources.services,
    notes: resources.notes,
  })
  .from(resources)
  .where(eq(resources.isActive, true));
for (const r of rows) console.log(`ROW ${JSON.stringify(r)}`);
console.log(`EXPORTED ${rows.length}`);
client.close();
