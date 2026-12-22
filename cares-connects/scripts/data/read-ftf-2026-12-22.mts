/** Read only: prints listings that mention Feeding the Foothills or PantryToGo. Changes nothing. */
import { like, or } from 'drizzle-orm';
import { client, db } from '../../src/server/db/client';
import { resources } from '../../src/server/db/schema';

console.log('Dry run against live, read only');
const rows = await db
  .select()
  .from(resources)
  .where(or(like(resources.name, '%Foothills%'), like(resources.services, '%PantryToGo%'), like(resources.address, '%Colfax%'), like(resources.address, '%Foresthill%')));
for (const r of rows) console.log(JSON.stringify(r));
client.close();
