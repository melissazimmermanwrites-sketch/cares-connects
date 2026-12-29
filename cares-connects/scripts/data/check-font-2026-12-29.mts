/** Read-only (2026-12-29): prints the font tags the live home page sends and how the font file is served (SEO1b). */
for (const path of ['/', '/resources']) {
  const res = await fetch(`https://caresconnects.org${path}`);
  const html = await res.text();
  console.log(`${path} HTTP ${res.status}, ${html.length} characters, cf-cache-status ${res.headers.get('cf-cache-status')}`);
  for (const m of html.match(/<link[^>]+(?:font|preload)[^>]*>/g) ?? []) console.log(`  ${m.slice(0, 200)}`);
  console.log(`  Montserrat faces: ${(html.match(/@font-face\s*{[^}]*Montserrat[^}]*}/g) ?? []).map((f) => f.replace(/\s+/g, ' ').slice(0, 220)).join('\n    ')}`);
}
const f = await fetch('https://caresconnects.org/fonts/montserrat-700-800-v1.woff2');
console.log(`font HTTP ${f.status} | ${f.headers.get('content-type')} | ${f.headers.get('cache-control')} | ${(await f.arrayBuffer()).byteLength} bytes`);
