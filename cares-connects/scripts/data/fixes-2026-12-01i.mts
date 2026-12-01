/**
 * One-off data fix (2026-12-01), requested by Melissa the same day ("check them"): the Placer
 * pantries on Feeding the Foothills' partner agency schedule that weren't in the database.
 * Verified under her active-presence rule: the schedule PDF was created and posted October 15,
 * 2026 (its text still says "Revised 5/19/26"). Partner agencies of a Feeding America food bank are
 * nonprofits or churches. Hours, addresses and phones are from that schedule.
 * Already listed and left alone: St. Vincent de Paul Lincoln and Roseville, Salvation Army Auburn.
 *
 * Fails before changing anything if a listing with the same name already exists.
 *   npm run data -- scripts/data/fixes-2026-12-01i.mts            # dry run
 *   npm run data -- scripts/data/fixes-2026-12-01i.mts --apply    # make the changes
 */
import { eq, inArray, or } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { categories, counties, resourceCategories, resourceCounties, resources, resourceTags, tags } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');
const ACTOR = 'data-fix: fixes-2026-12-01i';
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
    name: 'Alta Sierra First Baptist Church (Food Pantry)',
    ein: null,
    website: null,
    phone: '(530) 389-2168',
    address: '33990 Alta Bonny Nook Rd, Alta, CA 95701',
    mission: 'A church in Alta that runs a free food pantry as a Feeding the Foothills partner agency.',
    services: 'Free food pantry on Thursdays, 10 AM to noon.',
    notes: 'Partner pantry of Feeding the Foothills (formerly Placer Food Bank). Hours can change, so call ahead.',
    categories: ['food'],
    tags: ['food pantry', 'free groceries', 'faith-based', 'church', 'alta', 'placer county'],
  },
  {
    name: 'Sierra Reach Ministries (Food Pantry)',
    ein: null,
    website: null,
    phone: '(530) 878-2705',
    address: '18015 Applegate Rd, Applegate, CA 95703',
    mission: 'A faith-based ministry in Applegate that runs a free food pantry as a Feeding the Foothills partner agency.',
    services: 'Free food pantry on Thursdays, 9 to 11:30 AM.',
    notes: 'Partner pantry of Feeding the Foothills (formerly Placer Food Bank). Hours can change, so call ahead.',
    categories: ['food'],
    tags: ['food pantry', 'free groceries', 'faith-based', 'applegate', 'placer county'],
  },
  {
    name: 'Lord Sabaoth Ministries (Food Pantry)',
    ein: null,
    website: null,
    phone: '(916) 835-1199',
    address: '24500 Main St, Foresthill, CA 95631',
    mission: 'A faith-based ministry in Foresthill that runs a free food pantry as a Feeding the Foothills partner agency.',
    services: 'Free curbside food pantry on Wednesdays, 3 to 4:30 PM.',
    notes: 'Partner pantry of Feeding the Foothills (formerly Placer Food Bank). Hours can change, so call ahead.',
    categories: ['food'],
    tags: ['food pantry', 'free groceries', 'curbside', 'faith-based', 'foresthill', 'placer county'],
  },
  {
    name: 'Mountain Folk Food Bank',
    ein: null,
    website: null,
    phone: '(530) 320-3969',
    address: '3071 Iowa Hill Rd, Iowa Hill, CA 95713',
    mission: 'A community food pantry serving Iowa Hill as a Feeding the Foothills partner agency.',
    services: 'Free food on the 1st and 3rd Fridays of the month, plus 5th Fridays when there is one, 2 to 5 PM.',
    notes: 'Partner pantry of Feeding the Foothills (formerly Placer Food Bank). Hours can change, so call ahead.',
    categories: ['food'],
    tags: ['food pantry', 'free groceries', 'iowa hill', 'placer county'],
  },
  {
    name: 'Lincoln Amazing Grace Seventh-day Adventist Church (Food Pantry)',
    ein: null,
    website: null,
    phone: '(916) 408-4408',
    address: '600 McBean Park Dr, Lincoln, CA 95648',
    mission: 'A Lincoln church that runs a free food distribution as a Feeding the Foothills partner agency.',
    services: 'Free drive-thru food distribution on Mondays, noon to 2 PM, while supplies last. Grocery bags provided.',
    notes: 'Partner pantry of Feeding the Foothills (formerly Placer Food Bank). Hours can change, so call ahead.',
    categories: ['food'],
    tags: ['food pantry', 'free groceries', 'drive-thru', 'faith-based', 'church', 'lincoln', 'placer county'],
  },
  {
    name: 'First United Methodist Church of Loomis (Food Pantry)',
    ein: null,
    website: null,
    phone: '(916) 652-0469',
    address: '6414 Brace Rd, Loomis, CA 95650',
    mission: 'A Loomis church that runs a free food pantry as a Feeding the Foothills partner agency.',
    services: 'Free food pantry Monday to Friday, 10 AM to 1 PM. Closed on major holidays.',
    notes: 'Partner pantry of Feeding the Foothills (formerly Placer Food Bank). Hours can change, so call ahead.',
    categories: ['food'],
    tags: ['food pantry', 'free groceries', 'faith-based', 'church', 'loomis', 'placer county'],
  },
  {
    name: 'Lilies and Sparrows (Food Pantry)',
    ein: null,
    website: null,
    phone: '(530) 613-2878',
    address: 'The Oaks Church, 6217 Brace Rd, Loomis, CA 95650',
    mission: 'A Loomis food pantry that runs as a Feeding the Foothills partner agency.',
    services: 'Free food pantry on Thursdays, 10 AM to 1:30 PM, at The Oaks Church. Park in the overflow lot. Closed on major holidays.',
    notes: 'Partner pantry of Feeding the Foothills (formerly Placer Food Bank). Hours can change, so call ahead.',
    categories: ['food'],
    tags: ['food pantry', 'free groceries', 'faith-based', 'loomis', 'placer county'],
  },
  {
    name: 'Celebration Church Meadow Vista (Food Pantry)',
    ein: null,
    website: null,
    phone: '(530) 878-1365',
    address: '990 Meadow Gate Rd, Meadow Vista, CA 95722',
    mission: 'A Meadow Vista church that runs a free food pantry as a Feeding the Foothills partner agency.',
    services: 'Free food available after Sunday services.',
    notes: 'Partner pantry of Feeding the Foothills (formerly Placer Food Bank). Hours can change, so call ahead.',
    categories: ['food'],
    tags: ['food pantry', 'free groceries', 'faith-based', 'church', 'meadow vista', 'placer county'],
  },
  {
    name: 'Bridgeway Christian Church (Food Distribution)',
    ein: null,
    website: 'https://www.bridgeway.church/',
    phone: '(916) 238-5321',
    address: '8150 Industrial Ave, Building A, Roseville, CA 95678',
    mission: 'A Roseville church that runs a free food distribution as a Feeding the Foothills partner agency.',
    services: 'Free drive-thru food distribution on Thursdays, 10 AM to noon. Drive-thru only. Closed on major holidays.',
    notes: 'Partner pantry of Feeding the Foothills (formerly Placer Food Bank). Hours can change, so call ahead.',
    categories: ['food'],
    tags: ['food pantry', 'free groceries', 'drive-thru', 'faith-based', 'church', 'roseville', 'placer county'],
  },
  {
    name: 'First United Methodist Church of Roseville (Community Lunch)',
    ein: null,
    website: null,
    phone: '(916) 783-3464',
    address: '109 Washington Blvd, Roseville, CA 95678',
    mission: 'A Roseville church that serves a free community lunch as a Feeding the Foothills partner agency.',
    services: 'Free hot lunch (soup kitchen) on Mondays, noon to 12:45 PM.',
    notes: 'Partner of Feeding the Foothills (formerly Placer Food Bank). Call to confirm which Mondays the lunch is served.',
    categories: ['food'],
    tags: ['soup kitchen', 'hot meals', 'free meals', 'faith-based', 'church', 'roseville', 'placer county'],
  },
  {
    name: 'Harvest Community Church (Food Distribution)',
    ein: null,
    website: null,
    phone: '(916) 771-4781',
    address: '1376 Blue Oaks Blvd, Roseville, CA 95678',
    mission: 'A Roseville church that runs a free food distribution as a Feeding the Foothills partner agency.',
    services: 'Free drive-thru food distribution on the last Tuesday of the month, 4:30 to 5:30 PM, while supplies last.',
    notes: 'Partner pantry of Feeding the Foothills (formerly Placer Food Bank). Hours can change, so call ahead.',
    categories: ['food'],
    tags: ['food pantry', 'free groceries', 'drive-thru', 'faith-based', 'church', 'roseville', 'placer county'],
  },
  {
    name: 'Life Community Church (Food Pantry)',
    ein: null,
    website: 'https://www.lifecconline.com/',
    phone: '(916) 788-2697',
    address: '10020 Foothills Blvd, Roseville, CA 95747',
    mission: 'A Roseville church that runs a free food pantry as a Feeding the Foothills partner agency.',
    services: 'Free curbside food pantry on the 1st and 2nd Fridays of the month, 3 to 4 PM, while supplies last.',
    notes: 'Partner pantry of Feeding the Foothills (formerly Placer Food Bank). Hours can change, so call ahead.',
    categories: ['food'],
    tags: ['food pantry', 'free groceries', 'curbside', 'faith-based', 'church', 'roseville', 'placer county'],
  },
  {
    name: 'Rhema Christian Center (Food Pantry)',
    ein: null,
    website: null,
    phone: '(916) 780-2121',
    address: '658 Commerce Dr, Suite E, Roseville, CA 95678',
    mission: 'A Roseville church that runs a free food pantry as a Feeding the Foothills partner agency.',
    services: 'Free food pantry on the 3rd Saturday of the month, 10 AM to noon.',
    notes: 'Partner pantry of Feeding the Foothills (formerly Placer Food Bank). Hours can change, so call ahead.',
    categories: ['food'],
    tags: ['food pantry', 'free groceries', 'faith-based', 'church', 'roseville', 'placer county'],
  },
  {
    name: 'Roseville Alano Club (Food Distribution)',
    ein: null,
    website: null,
    phone: '(916) 781-2763',
    address: '111 5th St, Roseville, CA 95678',
    mission: 'A Roseville recovery community club that runs a free food distribution as a Feeding the Foothills partner agency.',
    services: 'Free food distribution on Fridays, 9 to 9:30 AM. Call ahead.',
    notes: 'Partner pantry of Feeding the Foothills (formerly Placer Food Bank). Hours can change, so call ahead.',
    categories: ['food'],
    tags: ['food pantry', 'free groceries', 'roseville', 'placer county'],
  },
  {
    name: 'The Salvation Army Roseville Corps (Food Pantry and Meals)',
    ein: null,
    website: null,
    phone: '(916) 784-3382',
    address: '100 Lincoln St, Roseville, CA 95678',
    mission: 'The Salvation Army\'s Roseville location, offering food, meals and social services as a Feeding the Foothills partner agency.',
    services: 'Free food pantry Monday to Thursday 9 AM to noon and 12:30 to 2:30 PM, and Friday 9 to 11 AM and 12:30 to 2:30 PM. Free breakfast Saturdays 8 to 9 AM and lunch Fridays 11 AM to noon. Also social services.',
    notes: 'Partner pantry of Feeding the Foothills (formerly Placer Food Bank). Hours can change, so call ahead.',
    categories: ['food'],
    tags: ['food pantry', 'free groceries', 'hot meals', 'free meals', 'faith-based', 'roseville', 'placer county'],
  },
  {
    name: 'Celebration Family Worship Center (Food Distribution)',
    ein: null,
    website: 'https://www.celebrationfamilyworshipcenter.com/',
    phone: '(530) 923-1849',
    address: '5721 Tenth St, Sheridan, CA 95681',
    mission: 'A Sheridan church that runs a free food distribution as a Feeding the Foothills partner agency.',
    services: 'Free curbside food distribution on the 4th Wednesday of the month, 6 to 8 PM. Check the website for dates.',
    notes: 'Second phone: (916) 521-4533. Partner pantry of Feeding the Foothills (formerly Placer Food Bank). Hours can change, so call ahead.',
    categories: ['food'],
    tags: ['food pantry', 'free groceries', 'curbside', 'faith-based', 'church', 'sheridan', 'placer county'],
  },
];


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


for (const n of NEW) console.log(`ADD "${n.name}" (Placer; ${n.categories.join(', ')}; verified)`);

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
});

console.log('\nDone.');
client.close();
