/**
 * One-off data fix (2026-12-01), approved by Melissa the same day ("Verify then add the proposed
 * food listings"; "Salt Mine in Lincoln offers food in Placer County"). Each new listing met her
 * active-presence rule (checked Dec 1; sources in the Needs Verification findings doc):
 *   Feeding the Foothills: (c) 2026 on its website.
 *   Auburn Interfaith Food Closet: 2026 footer on its website.
 *   Auburn Adventist Community Services, The Rock of Roseville: on Feeding the Foothills' partner
 *     pantry schedule posted October 2026; The Rock's own pantry page is current.
 * Lincoln Christian Life Center is NOT added: no website, not on the current partner schedule.
 * The Salt Mine was already listed (verified, in Food); this adds its hours and who it serves.
 *
 * Fails before changing anything if a listing with the same name or EIN already exists.
 *   npm run data -- scripts/data/fixes-2026-12-01g.mts            # dry run
 *   npm run data -- scripts/data/fixes-2026-12-01g.mts --apply    # make the changes
 */
import { and, eq, inArray, or } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { categories, counties, resourceCategories, resourceCounties, resources, resourceTags, tags } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');
const ACTOR = 'data-fix: fixes-2026-12-01g';
const now = new Date();

interface NewListing {
  name: string;
  ein: string | null;
  website: string;
  phone: string;
  address: string;
  mission: string;
  services: string;
  notes: string;
  categories: string[];
  tags: string[];
}

const NEW: NewListing[] = [
  {
    name: 'Feeding the Foothills (formerly Placer Food Bank)',
    ein: '941740316',
    website: 'https://feedingthefoothills.org/',
    phone: '(916) 783-0481',
    address: '8284 Industrial Ave, Roseville, CA 95678',
    mission:
      'To sustain communities by nourishing families experiencing food insecurity, educating the community about hunger, while advocating for hunger relief.',
    services:
      "The food bank for Placer, El Dorado and Nevada counties and a Feeding America member. Supplies a network of local partner food pantries and meal programs. Runs free monthly PantryToGo drive-thru distributions of pantry staples and fresh produce, plus household items when available, at sites in Placer and El Dorado counties. Helps people apply for CalFresh. Its website posts a current list of partner pantries with their days and hours.",
    notes:
      'PantryToGo dates and the partner pantry list: feedingthefoothills.org/get-food. Pantry hours change, so check with a pantry before you go.',
    categories: ['food'],
    tags: ['food bank', 'food pantry', 'free groceries', 'fresh produce', 'pantrytogo', 'drive-thru', 'calfresh', 'roseville', 'placer county'],
  },
  {
    name: 'Auburn Interfaith Food Closet',
    ein: '680424269',
    website: 'https://auburnfoodcloset.org/',
    phone: '(530) 885-1921',
    address: '1788 Auburn Ravine Rd, Auburn, CA 95603',
    mission:
      'The Auburn Interfaith Food Closet will provide nutritious food to those in need, preserving their dignity and encouraging self-reliance.',
    services:
      'Free groceries for people living in Central Placer County, from Loomis to Emigrant Gap and Lake of the Pines to Foresthill: enough for 12 meals per household member, once every 30 days. Open Monday to Friday 10 AM to 2 PM, Wednesday 4 PM to 7 PM, and the last Saturday of the month 10 AM to 2 PM. Monthly home delivery for low-income homebound seniors. Someone else can pick up your groceries with a signed Alternative Pickup Request form. Run entirely by volunteers with local faith communities.',
    notes:
      'Serves ZIP codes 95602, 95603, 95604, 95631, 95650, 95658, 95663, 95701, 95703, 95713, 95714, 95715, 95717, 95722 and 95736. Closed on federal holidays; closures are listed at auburnfoodcloset.org/hours-of-operation. Registration forms are on the website.',
    categories: ['food'],
    tags: ['food pantry', 'food closet', 'free groceries', 'home delivery', 'seniors', 'homebound', 'faith-based', 'auburn', 'loomis', 'foresthill', 'placer county'],
  },
  {
    name: 'Auburn Adventist Community Services (Auburn Seventh-day Adventist Church)',
    ein: null,
    website: 'https://auburnca.adventistchurch.org/',
    phone: '(530) 823-0345',
    address: '12225 Rock Creek Rd, Auburn, CA 95602',
    mission:
      'A Christian community service program sponsored by the Auburn Seventh-day Adventist Church, serving Auburn since the 1970s and working with other local organizations and churches on referrals.',
    services:
      'Mondays 9 AM to noon: a hot meal and sack lunch for people experiencing homelessness. Tuesdays 9 AM to noon: walk-in food for people who have housing. Also a food pantry, clothing closet, showers, community garden produce and a computer resource center.',
    notes: 'Call ahead to confirm hours.',
    categories: ['food', 'clothing'],
    tags: ['food pantry', 'hot meals', 'sack lunch', 'homeless services', 'clothing closet', 'showers', 'faith-based', 'church', 'auburn', 'placer county'],
  },
  {
    name: 'The Rock of Roseville (Food Pantry)',
    ein: null,
    website: 'https://www.therock.church/food-pantry',
    phone: '(916) 789-7625',
    address: '202 Bonita St, Roseville, CA 95678',
    mission: 'A Roseville church focused on restoring the broken to hope and wholeness in Christ.',
    services:
      'Free groceries every Thursday at 9:15 AM, open to anyone in need. Run by volunteers in partnership with Feeding the Foothills (formerly Placer Food Bank). Bring your own bags or a box.',
    notes: 'The food pantry is at 202 Bonita Street; the church meets at 725 Vernon Street, Roseville.',
    categories: ['food'],
    tags: ['food pantry', 'free groceries', 'faith-based', 'church', 'roseville', 'placer county'],
  },
];

const SALT_MINE = 'The Salt Mine';
const SALT_MINE_SERVICES =
  'Food closet for residents of Lincoln and Sheridan: pantry boxes of dry and canned goods, fresh boxes with produce, dairy and bread, and daypacks for people experiencing homelessness. Open Tuesday to Friday 9 AM to noon and Saturday noon to 1 PM. Bring proof that you live in Lincoln or Sheridan to set up your account. Holiday turkeys and food boxes start in early November. The Salt Mine Thrift Store, 105 Flocchini Circle, Lincoln, sells low-cost clothing and household goods.';

function fail(msg: string): never {
  console.error(`STOPPED, nothing changed: ${msg}`);
  client.close();
  process.exit(1);
}

console.log(`${apply ? 'APPLYING to' : 'Dry run against'} ${describeTarget(DATABASE_URL)}\n`);

const clash = await db
  .select({ id: resources.id, name: resources.name, ein: resources.ein })
  .from(resources)
  .where(
    or(
      inArray(resources.name, NEW.map((n) => n.name)),
      inArray(resources.ein, NEW.flatMap((n) => (n.ein ? [n.ein] : []))),
    ),
  );
if (clash.length) fail(`already in the database: ${JSON.stringify(clash)}`);

const [placer] = await db.select().from(counties).where(eq(counties.slug, 'placer'));
if (!placer) fail('Placer County missing');
const slugs = [...new Set(NEW.flatMap((n) => n.categories))];
const cats = await db.select().from(categories).where(inArray(categories.slug, slugs));
if (cats.length !== slugs.length) fail(`category missing: ${slugs.filter((s) => !cats.some((c) => c.slug === s))}`);

const salt = await db.select().from(resources).where(and(eq(resources.isActive, true), eq(resources.name, SALT_MINE)));
if (salt.length !== 1) fail(`expected one active "${SALT_MINE}", found ${salt.length}`);
console.log('BEFORE (Salt Mine):', JSON.stringify({ id: salt[0].id, services: salt[0].services }));
console.log('');

for (const n of NEW) console.log(`ADD "${n.name}" (Placer; ${n.categories.join(', ')}; verified)`);
console.log(`UPDATE #${salt[0].id} "${SALT_MINE}": services -> hours, who it serves, what it gives out`);

if (!apply) {
  console.log('\nDry run only. Re-run with --apply to make these changes.');
  client.close();
  process.exit(0);
}

await db.transaction(async (tx) => {
  for (const n of NEW) {
    const [row] = await tx
      .insert(resources)
      .values({
        name: n.name,
        ein: n.ein,
        website: n.website,
        phone: n.phone,
        address: n.address,
        mission: n.mission,
        services: n.services,
        notes: n.notes,
        verificationStatus: 'verified',
        verifiedAt: now,
        updatedBy: ACTOR,
        createdAt: now,
        updatedAt: now,
      })
      .returning({ id: resources.id });
    await tx.insert(resourceCounties).values({ resourceId: row.id, countyId: placer.id });
    for (const slug of n.categories) {
      await tx.insert(resourceCategories).values({ resourceId: row.id, categoryId: cats.find((c) => c.slug === slug)!.id });
    }
    for (const [position, name] of n.tags.entries()) {
      let [tag] = await tx.select().from(tags).where(eq(tags.name, name));
      if (!tag) [tag] = await tx.insert(tags).values({ name }).returning();
      await tx.insert(resourceTags).values({ resourceId: row.id, tagId: tag.id, position });
    }
    console.log(`added #${row.id} ${n.name}`);
  }
  await tx
    .update(resources)
    .set({ services: SALT_MINE_SERVICES, updatedBy: ACTOR, updatedAt: now })
    .where(eq(resources.id, salt[0].id));
});

console.log('\nDone.');
client.close();
