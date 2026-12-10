// boost-x-daily-20261210-2000 entry (Node 22, no dependencies).
// The entry is four quote posts on X; this program checks the list of them in POSTS.json and writes it to the output
// directory. Hard errors (bad JSON, wrong shape, not 1-4 distinct x.com status URLs) exit 1; a post outside the
// bounty's window only prints a warning, because the house, not this program, decides the window.
//
//   mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const botDir = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const WINDOW = {
  opens: Date.parse('2026-12-10T20:00:00.000Z'),
  closes: Date.parse('2026-12-11T20:00:00.000Z'),
};

// x.com / twitter.com, optional www. or mobile., then /<handle>/status/<id> or /i/web/status/<id>.
const STATUS = /^https?:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/(?:i\/web|([A-Za-z0-9_]{1,15}))\/status\/(\d+)(?:[/?#].*)?$/;

function die(why: string): never {
  console.error(`POSTS.json: ${why}`);
  process.exit(1);
}

// X ids are snowflakes: the bits above 22 count milliseconds since 2010-11-04T01:42:54.657Z.
function madeAt(id: string): number {
  return Number(BigInt(id) >> 22n) + 1288834974657;
}

let raw: string;
try {
  raw = readFileSync(join(botDir, 'POSTS.json'), 'utf8');
} catch (e) {
  die(`cannot read it from ${botDir} (${(e as Error).message})`);
}

let parsed: unknown;
try {
  parsed = JSON.parse(raw);
} catch (e) {
  die(`not JSON (${(e as Error).message})`);
}

const list = (parsed as { posts?: unknown })?.posts;
if (!Array.isArray(list)) die('expected {"posts": [...]}');
if (list.length === 0 || list.length > 4) die(`lists ${list.length} posts; 1 to 4 are allowed`);

const seen = new Set<string>();
for (const [i, url] of list.entries()) {
  if (typeof url !== 'string') die(`post ${i + 1} is not a string`);
  const m = STATUS.exec(url.trim());
  if (!m) die(`post ${i + 1} is not an x.com status URL: ${url}`);
  if (m[1]?.toLowerCase() === 'makefunai') die(`post ${i + 1} is make.fun's own post, not a quote of it`);
  if (seen.has(m[2])) die(`post ${i + 1} repeats status ${m[2]}`);
  seen.add(m[2]);
  const t = madeAt(m[2]);
  if (t < WINDOW.opens || t >= WINDOW.closes) {
    console.error(`POSTS.json (warning): post ${i + 1} is from ${new Date(t).toISOString()}, outside the window`);
  }
}

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'POSTS.json'), raw);
