/** Read-only (2026-12-28): loads the new Acres of Hope post on the live site and prints what a reader and a crawler get. */
const url = 'https://caresconnects.org/blog/acres-of-hope-auburn';
for (const ua of ['Mozilla/5.0 (CARES post check)', 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)']) {
  const res = await fetch(url, { headers: { 'user-agent': ua }, redirect: 'manual' });
  const html = await res.text();
  const title = /<title>([^<]*)<\/title>/.exec(html)?.[1];
  const desc = /<meta name="description" content="([^"]*)"/.exec(html)?.[1];
  const h2 = [...html.matchAll(/<h2[^>]*>([^<]*)<\/h2>/g)].map((m) => m[1]);
  console.log(`${ua.slice(0, 40)} -> ${res.status}; title: ${title}; description: ${desc}`);
  console.log(`  h2: ${h2.join(' | ')}`);
  console.log(`  has ReNew: ${html.includes('ReNew')}; has (530) 878-8030: ${html.includes('878-8030')}; has Applegate: ${html.includes('Applegate')}; listing link: ${html.includes('/resource/38-acres-of-hope')}`);
}
const sm = await (await fetch('https://caresconnects.org/sitemap.xml')).text();
console.log(`sitemap lists the post: ${sm.includes('/blog/acres-of-hope-auburn')}`);
const blog = await (await fetch('https://caresconnects.org/blog')).text();
console.log(`blog index lists the post: ${blog.includes('acres-of-hope-auburn')}`);
