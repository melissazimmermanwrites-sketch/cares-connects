/** Read-only lookup (2026-12-04): prints kept and archived text for the D17 wording edits. */
import { inArray } from 'drizzle-orm';
import { client, db } from '../../src/server/db/client';
import { resources } from '../../src/server/db/schema';
const rows = await db.select().from(resources).where(inArray(resources.id, [411, 412, 55, 56, 254, 255, 100, 101]));
for (const r of rows.sort((a, b) => a.id - b.id))
  console.log(`#${r.id} active=${r.isActive} ${r.name}\n  website: ${r.website}\n  services: ${r.services}\n  notes: ${r.notes}\n`);
client.close();
