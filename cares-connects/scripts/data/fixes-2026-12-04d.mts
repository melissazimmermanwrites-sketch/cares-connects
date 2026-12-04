/**
 * One-off data fix (2026-12-04): Sacramento Food Bank & Family Services (#356), the home page's
 * example listing, has no EIN, so it was labeled "Public program". Adds its EIN, 94-3315566
 * (Charity Navigator / ProPublica), and links the matching IRS candidate if there is one.
 * Stops if another listing already has the EIN.
 *   npm run data -- scripts/data/fixes-2026-12-04d.mts            # dry run
 *   npm run data -- scripts/data/fixes-2026-12-04d.mts --apply    # make the change
 */
import { eq } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { discoveries, resources } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');
const ID = 356;
const EIN = '943315566';
console.log(`${apply ? 'APPLYING to' : 'Dry run against'} ${describeTarget(DATABASE_URL)}\n`);

const [row] = await db
  .select({ id: resources.id, name: resources.name, ein: resources.ein })
  .from(resources)
  .where(eq(resources.id, ID));
const owners = await db
  .select({ id: resources.id, name: resources.name })
  .from(resources)
  .where(eq(resources.ein, EIN));
const [cand] = await db.select().from(discoveries).where(eq(discoveries.ein, EIN));
console.log('listing:', JSON.stringify(row));
console.log('listings with this EIN:', JSON.stringify(owners));
console.log(
  'IRS candidate:',
  cand ? `${cand.name} status=${cand.status} resource=${cand.resourceId}` : 'none',
);

if (!row || row.name !== 'Sacramento Food Bank & Family Services')
  console.log('STOPPED: #356 is not the expected listing');
else if (owners.some((o) => o.id !== ID)) console.log('STOPPED: another listing has this EIN');
else if (!apply)
  console.log(`\nSET ein=${EIN} on #${ID}${cand ? '; link IRS candidate' : ''}\nDry run only.`);
else {
  await db
    .update(resources)
    .set({ ein: EIN, updatedBy: 'data-fix: fixes-2026-12-04d', updatedAt: new Date() })
    .where(eq(resources.id, ID));
  if (cand)
    await db
      .update(discoveries)
      .set({ status: 'listed', resourceId: ID })
      .where(eq(discoveries.ein, EIN));
  console.log(`Done: #${ID} ein=${EIN}`);
}
client.close();
