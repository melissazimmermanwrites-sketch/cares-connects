/** Read-only lookup (2026-12-05): text for D8 and #434, and listings that teach money skills (D6 tag). */
import { and, eq, inArray } from 'drizzle-orm';
import { client, db } from '../../src/server/db/client';
import { resources, resourceTags, tags } from '../../src/server/db/schema';
for (const r of await db.select().from(resources).where(inArray(resources.id, [356, 434])))
  console.log(`#${r.id} ${r.name}\n  website: ${r.website}\n  mission: ${r.mission}\n  services: ${r.services}\n  notes: ${r.notes}\n`);
const MONEY = /financial (literacy|education|wellness|coaching|capability|empowerment|counsel)|money management|money skills|budget(ing)? (class|workshop|counsel|coach|help|education)|credit counsel|credit repair|debt (counsel|management)|wealth.building|homebuyer education|tax prep|VITA|financial management|savings|banking/i;
const live = await db.select({ id: resources.id, name: resources.name, services: resources.services, mission: resources.mission }).from(resources).where(eq(resources.isActive, true));
for (const r of live) {
  const m = `${r.services ?? ''} ${r.mission ?? ''}`.match(MONEY);
  if (m) console.log(`MONEY #${r.id} ${r.name.slice(0, 70)} | matched "${m[0]}"`);
}
const t = await db.select({ id: tags.id, name: tags.name }).from(tags).where(inArray(tags.name, ['economic education', 'financial literacy', 'small business support', 'job placement', 'job training', 'employment assistance', 'entrepreneurship']));
console.log('EXISTING TAGS', JSON.stringify(t));
client.close();
