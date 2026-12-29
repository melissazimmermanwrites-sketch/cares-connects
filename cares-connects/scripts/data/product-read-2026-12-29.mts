/**
 * Read-only (2026-12-29) for the weekly product run. Changes nothing.
 *  1. Runs the seeker test set against the live site.
 *  2. Prints the public listings (the same fields the public API returns), to test ranking changes
 *     locally against today's real listings.
 *  3. Prints typed searches from the search records ENCRYPTED. This repo and its workflow logs are
 *     public, and people type personal things into a search box, so the text is encrypted to a
 *     one-time key held only by the session that started the run.
 */
import { createCipheriv, publicEncrypt, randomBytes } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { sql } from 'drizzle-orm';
import { client, db } from '../../src/server/db/client';
import { passes, SEEKER_CASES } from '../seeker-test-set.mts';

const BASE = 'https://caresconnects.org';
const PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MIIBojANBgkqhkiG9w0BAQEFAAOCAY8AMIIBigKCAYEA27PIyHfz68rCWooRgdIa
vrW4YtyNgNvDED/UhjjrQkWpnXeHv62tbMphNvMUj2TsxCasGLw5Cb5GrB7OmxX0
+6Qff7HdgwvVVY4rtKEPJtWGuZeMTHh7BvU6ihrzjcWghzdir+rBa6FkTaEDmf4P
g2HfEURLCycJ26E9/MZXqgx9I0L2suB4KSn9v/L1rKa857ttKmyXmOjQ1bgN/TeA
PxuzVjWpKNSoS1jIVHxvsHov2I7S4ReAW0mgy0hfkB0ABbxW4qBMTTiqsiyZFRLB
xFbj6Q3c71lpNEs/A+VysZlS4z9HgQNNuuXm6rtnGHwastba4zhd6hRCuL5LbJCe
HII5+1nkmRu3rvDyZ1R4uHTDG5phfR0kOxRyubkj3D8ub7Ks3AhXjZmthVtSXffo
//uPgOGeMKmRR22kmNVdNjHdiqHhtHQfNgS3nyeHUVOxxf1mcQMBjX2t/nksmHpS
eIpOJd1olresMdhy/YTjrwHrl7Vo0p0BWsF5jgp7vfnhAgMBAAE=
-----END PUBLIC KEY-----`;

let passed = 0;
for (const c of SEEKER_CASES) {
  const res = await fetch(`${BASE}/api/resources?${new URLSearchParams({ q: c.q })}`);
  const top = res.ok ? ((await res.json()) as { id: number }[]) : [];
  const ids = top.slice(0, 5).map((r) => r.id);
  const ok = passes(c, ids);
  if (ok) passed++;
  console.log(`SEEK ${ok ? 'ok  ' : 'MISS'} ${c.q} | ${ids.join(', ')} | ${top.length}`);
}
console.log(`SEEK TOTAL ${passed} of ${SEEKER_CASES.length}`);

function chunks(label: string, b64: string): void {
  for (let i = 0; i < b64.length; i += 4000) console.log(`${label} ${b64.slice(i, i + 4000)}`);
}

const listings: unknown[] = [];
for (let page = 1; ; page++) {
  const res = await fetch(`${BASE}/api/resources/directory?page=${page}`);
  if (!res.ok) throw new Error(`directory page ${page}: HTTP ${res.status}`);
  const body = (await res.json()) as { items: unknown[]; total: number };
  listings.push(...body.items);
  if (!body.items.length || listings.length >= body.total) break;
}
console.log(`LISTINGS ${listings.length}`);
chunks('LDATA', gzipSync(JSON.stringify(listings)).toString('base64'));

const searches = await db.all(sql`
  select query, county, source, needs, count(*) n, min(matched_count) m, max(result_count) r, min(day) d0, max(day) d1
  from search_events where query is not null group by query, county, source order by n desc`);
const key = randomBytes(32);
const iv = randomBytes(12);
const cipher = createCipheriv('aes-256-gcm', key, iv);
const data = Buffer.concat([cipher.update(gzipSync(JSON.stringify(searches))), cipher.final()]);
console.log(`SEARCHES ${searches.length} distinct (encrypted)`);
chunks('EKEY', publicEncrypt(PUBLIC_KEY, key).toString('base64'));
chunks('EDATA', Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64'));
client.close();
