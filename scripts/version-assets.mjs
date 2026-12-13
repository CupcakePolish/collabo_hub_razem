import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const entry = new URL('index.html', root);
const html = readFileSync(entry, 'utf8');
const assets = /(<(?:script|link)\b[^>]*?\b(?:src|href)=")(assets\/[^"?]+\.(?:js|css))(?:\?v=[^"]*)?"(?: integrity="[^"]*")?/g;
const changed = [];
const updated = html.replace(assets, (tag, start, path) => {
  const digest = createHash('sha256').update(readFileSync(new URL(path, root))).digest();
  const next = `${start}${path}?v=${digest.toString('hex').slice(0, 12)}" integrity="sha256-${digest.toString('base64')}"`;
  if (next !== tag) changed.push(path);
  return next;
});

if (process.argv.includes('--check')) {
  if (changed.length) {
    console.error('Zaktualizuj wersje plików poleceniem node scripts/version-assets.mjs:', changed.join(', '));
    process.exitCode = 1;
  }
} else if (changed.length) {
  writeFileSync(entry, updated);
}
