/** Read-only check (2026-12-05): how the live site answers a crawler vs a person on search URLs. */
const BOT = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';
const SEMRUSH = 'Mozilla/5.0 (compatible; SemrushBot/7~bl; +http://www.semrush.com/bot.html)';
const PERSON = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const base = 'https://caresconnects.org';
for (const [who, ua] of [['Googlebot', BOT], ['SemrushBot', SEMRUSH], ['person', PERSON]] as const)
  for (const path of ['/find?q=food', '/api/resources?q=food', '/find', '/category/food', '/ca-placer-county', '/resources', '/blog/how-to-apply-for-calfresh-sacramento-placer']) {
    const r = await fetch(base + path, { headers: { 'User-Agent': ua }, redirect: 'manual' });
    console.log(`CHECK ${who.padEnd(10)} ${path.padEnd(50)} ${r.status} ${r.headers.get('location') ?? ''}`);
  }
