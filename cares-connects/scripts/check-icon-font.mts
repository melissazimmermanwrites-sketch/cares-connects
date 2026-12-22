/**
 * The icon font loads only the icons the site uses (icon_names= in src/index.html), which cuts
 * it from about 318 KB to a few KB (SEO1a). An icon missing from that list shows as its name in
 * plain text, so this check finds every icon name in src/app and fails if one isn't listed.
 *
 *   npm run data -- scripts/check-icon-font.mts
 *
 * It reads: literal <mat-icon>name</mat-icon>, quoted names inside {{ }} in a <mat-icon>,
 * `icon: 'name'` properties, `?? 'name'` fallbacks next to an icon, and the values of any
 * object named *ICONS. Add a new pattern here if icons come from somewhere else.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('../src/', import.meta.url).pathname;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.(ts|html)$/.test(name) && !name.endsWith('.spec.ts') ? [path] : [];
  });
}

const NAME = /^[a-z][a-z0-9_]*$/;

export function iconsUsed(): Map<string, string> {
  const found = new Map<string, string>();
  const add = (name: string, where: string) => {
    if (NAME.test(name) && !found.has(name)) found.set(name, where);
  };
  for (const path of files(join(ROOT, 'app'))) {
    const text = readFileSync(path, 'utf8');
    const where = path.slice(ROOT.length);
    for (const m of text.matchAll(/<mat-icon\b[^>]*>([\s\S]*?)<\/mat-icon>/g)) {
      const inner = m[1].trim();
      if (!inner.includes('{{')) add(inner, where);
      else for (const q of inner.matchAll(/(?:[?:]|\{\{)\s*'([a-z0-9_]+)'/g)) add(q[1], where);
    }
    for (const m of text.matchAll(/\bicon\s*:\s*'([a-z0-9_]+)'/g)) add(m[1], where);
    for (const m of text.matchAll(/ICONS?\b[^\n]*\?\?\s*'([a-z0-9_]+)'/g)) add(m[1], where);
    for (const m of text.matchAll(/[A-Z_]*ICONS\s*(?::[^=]+)?=\s*\{([\s\S]*?)\};/g)) {
      for (const v of m[1].matchAll(/:\s*'([a-z0-9_]+)'/g)) add(v[1], where);
    }
  }
  return found;
}

export function iconsListed(): string[] {
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  const m = html.match(/Material\+Symbols\+Outlined[^"]*?&icon_names=([a-z0-9_,]+)/);
  return m ? m[1].split(',') : [];
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const used = iconsUsed();
  const listed = iconsListed();
  const missing = [...used].filter(([name]) => !listed.includes(name));
  const sorted = [...listed].sort();
  const problems: string[] = [];
  if (!listed.length) problems.push('index.html has no icon_names= list');
  if (listed.join(',') !== sorted.join(',')) problems.push('icon_names must be in alphabetical order (Google requires it)');
  for (const [name, where] of missing) problems.push(`"${name}" (used in ${where}) is not in icon_names`);
  console.log(`${used.size} icons used, ${listed.length} listed`);
  console.log(`icon_names=${[...used.keys()].sort().join(',')}`);
  if (problems.length) {
    for (const p of problems) console.log(`FAIL  ${p}`);
    process.exit(1);
  }
  console.log('ok    every icon the site uses is in the font');
}
