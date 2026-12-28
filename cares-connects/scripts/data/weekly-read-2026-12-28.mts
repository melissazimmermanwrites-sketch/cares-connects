/**
 * Read-only lookup (2026-12-28) for the weekly listings expansion. Changes nothing.
 * Prints: coverage by category and county, search records so far, the oldest verified listings,
 * a compact list of every listing (for dedupe) and IRS discovery counts for the two counties.
 */
import { sql } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';

console.log(`Read-only check of ${describeTarget(DATABASE_URL)}\n`);
const q = async <T,>(s: ReturnType<typeof sql>) => (await db.all(s)) as T[];

const cov = await q<{ slug: string; county: string; n: number }>(sql`
  select c.slug, co.slug as county, count(distinct r.id) as n
  from resources r join resource_categories rc on rc.resource_id = r.id join categories c on c.id = rc.category_id
  join resource_counties rco on rco.resource_id = r.id join counties co on co.id = rco.county_id
  where r.is_active = 1 and co.slug in ('placer','sacramento') and r.name not like '%211%'
  group by c.slug, co.slug order by c.slug`);
const cats = await q<{ slug: string; name: string }>(sql`select slug, name from categories order by sort_order`);
for (const c of cats) {
  const p = cov.find((x) => x.slug === c.slug && x.county === 'placer')?.n ?? 0;
  const s = cov.find((x) => x.slug === c.slug && x.county === 'sacramento')?.n ?? 0;
  console.log(`COV ${c.slug} | ${c.name} | placer ${p} | sacramento ${s}`);
}

const [ev] = await q<{ n: number; d0: string; d1: string }>(sql`select count(*) n, min(day) d0, max(day) d1 from search_events`);
console.log(`\nSEARCH total ${ev.n} from ${ev.d0} to ${ev.d1}`);
const byNeed = await q<{ need: string; county: string; n: number; zero: number; few: number }>(sql`
  select coalesce(json_extract(needs,'$[0]'),'(none)') need, coalesce(county,'(any)') county, count(*) n,
    sum(case when matched_count = 0 then 1 else 0 end) zero, sum(case when matched_count between 1 and 3 then 1 else 0 end) few
  from search_events where repeat_in_visit = 0 group by 1,2 order by n desc`);
for (const r of byNeed) console.log(`SEARCH ${r.need} | ${r.county} | ${r.n} | zero ${r.zero} | few ${r.few}`);
const byDay = await q<{ day: string; n: number }>(sql`select day, count(*) n from search_events group by 1 order by 1`);
console.log(`DAYS ${byDay.map((d) => `${d.day}:${d.n}`).join(', ')}`);
const bySrc = await q<{ source: string; n: number }>(sql`select source, count(*) n from search_events group by 1`);
console.log(`SOURCES ${bySrc.map((d) => `${d.source}:${d.n}`).join(', ')}`);
const needCounty = await q<{ need: string; county: string; n: number; zero: number; few: number }>(sql`
  select j.value need, coalesce(county,'(any)') county, count(*) n,
    sum(case when matched_count = 0 then 1 else 0 end) zero, sum(case when matched_count between 1 and 3 then 1 else 0 end) few
  from search_events, json_each(search_events.needs) j where repeat_in_visit = 0 group by 1,2 order by n desc`);
for (const r of needCounty) console.log(`NEEDANY ${r.need} | ${r.county} | ${r.n} | zero ${r.zero} | few ${r.few}`);
const allQ = await q<{ query: string; county: string; n: number; m: number }>(sql`
  select query, coalesce(county,'(any)') county, count(*) n, min(matched_count) m from search_events where query is not null group by 1,2 order by n desc limit 120`);
for (const r of allQ) console.log(`Q "${r.query}" | ${r.county} | ${r.n} | min matched ${r.m}`);
const zeroQ = await q<{ query: string; county: string; n: number }>(sql`
  select query, coalesce(county,'(any)') county, count(*) n from search_events where matched_count = 0 and query is not null group by 1,2 order by n desc limit 40`);
for (const r of zeroQ) console.log(`ZERO "${r.query}" | ${r.county} | ${r.n}`);

// Dec 21 additions: needs ranked over the whole period and the last 7 days, typed searches only vs all,
// with zero and few counts, plus the few/zero queries per need (to tell tag-pill clicks from real gaps).
for (const [label, since] of [['ALL', '2026-12-01'], ['WEEK', '2026-12-21']] as const) {
  const rows = await q<{ need: string; county: string; n: number; typed: number; zero: number; few: number }>(sql`
    select j.value need, coalesce(county,'(any)') county, count(*) n,
      sum(case when source = 'search' then 1 else 0 end) typed,
      sum(case when matched_count = 0 then 1 else 0 end) zero, sum(case when matched_count between 1 and 3 then 1 else 0 end) few
    from search_events, json_each(search_events.needs) j where repeat_in_visit = 0 and day >= ${since} group by 1,2 order by n desc`);
  for (const r of rows) console.log(`RANK${label} ${r.need} | ${r.county} | ${r.n} | typed ${r.typed} | zero ${r.zero} | few ${r.few}`);
  const first = await q<{ need: string; n: number; zero: number; few: number }>(sql`
    select coalesce(json_extract(needs,'$[0]'),'(none)') need, count(*) n,
      sum(case when matched_count = 0 then 1 else 0 end) zero, sum(case when matched_count between 1 and 3 then 1 else 0 end) few
    from search_events where repeat_in_visit = 0 and day >= ${since} group by 1 order by n desc`);
  for (const r of first) console.log(`FIRST${label} ${r.need} | ${r.n} | zero ${r.zero} | few ${r.few}`);
}
const fewQ = await q<{ need: string; query: string; county: string; n: number; m: number }>(sql`
  select coalesce(json_extract(needs,'$[0]'),'(none)') need, coalesce(query,'(browse)') query, coalesce(county,'(any)') county, count(*) n, min(matched_count) m
  from search_events where matched_count <= 3 and day >= '2026-12-21' group by 1,2,3 order by 1, n desc`);
for (const r of fewQ) console.log(`FEWQ ${r.need} | "${r.query}" | ${r.county} | ${r.n} | min ${r.m}`);
const clicks = await q<{ action: string; n: number }>(sql`select action, count(*) n from search_actions group by 1`);
console.log(`ACTIONS ${clicks.map((c) => `${c.action}:${c.n}`).join(', ')}`);

const old = await q<Record<string, unknown>>(sql`
  select r.id, r.name, r.website, r.phone, date(r.verified_at,'unixepoch') v,
    (select group_concat(co.slug) from resource_counties rco join counties co on co.id = rco.county_id where rco.resource_id = r.id) counties,
    (select group_concat(c.slug) from resource_categories rc join categories c on c.id = rc.category_id where rc.resource_id = r.id) cats
  from resources r where r.is_active = 1 and r.verification_status = 'verified'
  order by r.verified_at asc, r.id asc limit 120`);
console.log('');
for (const r of old) console.log(`OLD #${r.id} | ${r.v} | ${r.name} | ${r.website} | ${r.phone} | ${r.counties} | ${r.cats}`);

const all = await q<Record<string, unknown>>(sql`
  select r.id, r.is_active a, r.verification_status s, r.name, r.phone, r.website,
    (select group_concat(co.slug) from resource_counties rco join counties co on co.id = rco.county_id where rco.resource_id = r.id) counties,
    (select group_concat(c.slug) from resource_categories rc join categories c on c.id = rc.category_id where rc.resource_id = r.id) cats
  from resources r order by r.id`);
console.log('');
for (const r of all) console.log(`ALL #${r.id} | ${r.a ? 'active' : 'ARCHIVED'} | ${r.s} | ${r.name} | ${r.phone ?? ''} | ${r.website ?? ''} | ${r.counties ?? ''} | ${r.cats ?? ''}`);

const disc = await q<{ cat: string; county: string; status: string; n: number }>(sql`
  select coalesce(d.category_slug,'(none)') cat, co.slug county, d.status, count(*) n from discoveries d left join counties co on co.id = d.county_id
  group by 1,2,3 order by 1,2,3`);
console.log('');
for (const r of disc) console.log(`DISC ${r.cat} | ${r.county} | ${r.status} | ${r.n}`);
const discNew = await q<Record<string, unknown>>(sql`
  select d.ein, d.name, d.city, co.slug county, d.ntee, d.ruling, d.category_slug cat from discoveries d left join counties co on co.id = d.county_id
  where d.status in ('new','available') and d.in_irs = 1 order by d.category_slug, co.slug, d.name`);
console.log('');
for (const r of discNew) console.log(`DN ${r.cat} | ${r.county} | ${r.ein} | ${r.name} | ${r.city} | ${r.ntee} | ${r.ruling}`);
const tagsTop = await q<{ name: string; n: number }>(sql`select t.name, count(*) n from resource_tags rt join tags t on t.id = rt.tag_id group by 1 order by 2 desc limit 80`);
console.log(`\nTAGS ${tagsTop.map((t) => `${t.name}(${t.n})`).join(', ')}`);

// Dec 28 additions: full detail for the re-check queue (oldest verified) and for the likely categories.
const detail = await q<Record<string, unknown>>(sql`
  select r.id, r.name, r.website, r.phone, r.address, r.services, r.notes, date(r.verified_at,'unixepoch') v
  from resources r where r.is_active = 1 and r.verification_status = 'verified'
  order by r.verified_at asc, r.id asc limit 70`);
console.log('');
for (const r of detail) console.log(`OLDX #${r.id} | ${r.v} | ${r.name} | ${r.website} | ${r.phone} | ${r.address ?? ''} | S: ${String(r.services ?? '').replace(/\s+/g, ' ').slice(0, 300)}`);
for (const cat of ['%aging%', '%transport%', '%home%help%', '%legal%']) {
  const rows = await q<Record<string, unknown>>(sql`
    select r.id, r.name, r.website, r.phone, r.verification_status s,
      (select group_concat(co.slug) from resource_counties rco join counties co on co.id = rco.county_id where rco.resource_id = r.id) counties
    from resources r join resource_categories rc on rc.resource_id = r.id join categories c on c.id = rc.category_id
    where r.is_active = 1 and c.slug like ${cat} order by r.id`);
  for (const r of rows) console.log(`CAT ${cat} | #${r.id} | ${r.s} | ${r.name} | ${r.website} | ${r.phone} | ${r.counties}`);
}
client.close();
