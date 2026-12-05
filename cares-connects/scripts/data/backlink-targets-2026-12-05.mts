/**
 * Read-only report (2026-12-05): which listed organizations are good backlink outreach targets
 * (a resources/links page or an active blog). Reads active listings, groups them by website
 * domain, fetches each home page (and the resources and blog pages it finds), and prints one
 * ROWJSON line per domain. Changes nothing in the database, with or without --apply.
 */
import { sql } from 'drizzle-orm';
import { client, db } from '../../src/server/db/client';

type Row = { id: number; name: string; website: string; cats: string | null; counties: string | null };
const rows = (await db.all(sql`
  select r.id, r.name, r.website,
    (select group_concat(c.name, '; ') from resource_categories rc join categories c on c.id = rc.category_id where rc.resource_id = r.id) as cats,
    (select group_concat(co.name, '; ') from resource_counties rx join counties co on co.id = rx.county_id where rx.resource_id = r.id) as counties
  from resources r where r.is_active = 1 and r.website is not null and r.website <> '' and r.name not like '211 %'`)) as Row[];

const SKIP = /(^|\.)(facebook|instagram|linktr|linkedin|twitter|x|youtube|google|eventbrite|squarespace|wix|yelp)\.(com|ee|net)$/i;
const byDomain = new Map<string, Row[]>();
for (const r of rows) {
  let host: string;
  try { host = new URL(r.website).hostname.toLowerCase().replace(/^www\./, ''); } catch { continue; }
  if (SKIP.test(host)) continue;
  byDomain.set(host, [...(byDomain.get(host) ?? []), r]);
}
console.log(`listings with websites: ${rows.length}; unique domains: ${byDomain.size}`);

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
async function get(url: string): Promise<{ url: string; html: string } | null> {
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'text/html' }, redirect: 'follow', signal: AbortSignal.timeout(15000) });
    if (!res.ok) return null;
    const html = (await res.text()).slice(0, 1_500_000);
    return { url: res.url, html };
  } catch { return null; }
}
const strip = (s: string) => s.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
function links(html: string, base: string) {
  const out: { href: string; text: string }[] = [];
  for (const m of html.matchAll(/<a\s[^>]*href\s*=\s*["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    try { out.push({ href: new URL(m[1], base).href, text: strip(m[2]).slice(0, 80) }); } catch { /* skip */ }
  }
  return out;
}
const RES = /(^|[\s/_-])(resources?|helpful[\s_-]?links|useful[\s_-]?links|community[\s_-]?(links|resources)|links|referrals?)([\s/_.-]|$)/i;
const BLOG = /(^|[\s/_-])(blog|news|stories|articles|updates|newsroom|press)([\s/_.-]|$)/i;

async function scan(host: string, list: Row[]) {
  const home = await get(`https://${host}/`) ?? await get(list[0].website);
  const base = { domain: host, listings: list.map((r) => `#${r.id} ${r.name}`).join(' | '), ids: list.map((r) => r.id),
    cats: [...new Set(list.flatMap((r) => (r.cats ?? '').split('; ').filter(Boolean)))].join('; '),
    counties: [...new Set(list.flatMap((r) => (r.counties ?? '').split('; ').filter(Boolean)))].join('; '),
    gov: /\.(gov|ca\.us|us)$/.test(host) };
  if (!home) return { ...base, reachable: false };
  const ls = links(home.html, home.url);
  const internal = ls.filter((l) => { try { return new URL(l.href).hostname.replace(/^www\./, '') === host; } catch { return false; } });
  const pick = (re: RegExp) => internal.find((l) => re.test(new URL(l.href).pathname) || re.test(l.text));
  const resLink = pick(RES);
  const blogLink = pick(BLOG);
  const partnersLink = internal.find((l) => /partner/i.test(new URL(l.href).pathname) || /partners/i.test(l.text));
  const emails = [...new Set([...home.html.matchAll(/mailto:([^"'?>\s]+)/gi)].map((m) => m[1].toLowerCase()))].filter((e) => !/\.(png|jpg|gif)$/.test(e)).slice(0, 3);
  const contact = internal.find((l) => /contact/i.test(l.href) || /contact/i.test(l.text));
  let resExternal = 0, resLinksCares = false;
  if (resLink) {
    const p = await get(resLink.href);
    if (p) {
      const pl = links(p.html, p.url);
      resExternal = new Set(pl.map((l) => { try { return new URL(l.href).hostname.replace(/^www\./, ''); } catch { return ''; } }).filter((h) => h && h !== host && !SKIP.test(h))).size;
      resLinksCares = /caresconnects\.org/i.test(p.html);
    }
  }
  let blog2026 = false;
  if (blogLink) { const b = await get(blogLink.href); blog2026 = !!b && /\b2026\b/.test(strip(b.html)); }
  return { ...base, reachable: true, resources: resLink?.href ?? '', resExternal, blog: blogLink?.href ?? '', blog2026,
    partners: partnersLink?.href ?? '', emails: emails.join(', '), contact: contact?.href ?? '',
    linksCares: /caresconnects\.org/i.test(home.html) || resLinksCares };
}

const domains = [...byDomain.entries()];
let i = 0, done = 0;
await Promise.all(Array.from({ length: 10 }, async () => {
  while (i < domains.length) {
    const [host, list] = domains[i++];
    const r = await scan(host, list);
    console.log('ROWJSON ' + JSON.stringify(r));
    done++;
  }
}));
console.log(`scanned ${done} domains`);
client.close();
