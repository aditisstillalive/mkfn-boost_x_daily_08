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

// The account POST_TEXT.md's drafts are written for. The house reads each post's real author; here a different
// handle, or more than one, is only a warning.
const ACCOUNT = 'postduluaja';

// x.com / twitter.com, optional www. or mobile., then /<handle>/status/<id> or /i/web/status/<id>; the id is digits
// only (a snowflake fits in 19-20 digits) and a query or fragment after it is read past.
const STATUS = /^https?:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/(?:i\/web|([A-Za-z0-9_]{1,15}))\/status\/(\d{1,20})(?:[/?#].*)?$/;

function die(why: string): never {
  console.error(`POSTS.json: ${why}`);
  process.exit(1);
}

function warn(why: string): void {
  console.error(`POSTS.json (warning): ${why}`);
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
  parsed = JSON.parse(raw.replace(/^﻿/, '')); // an editor's byte-order mark is not part of the JSON
} catch (e) {
  die(`not JSON (${(e as Error).message})`);
}

const list = (parsed as { posts?: unknown })?.posts;
if (!Array.isArray(list)) die('expected {"posts": [...]}');
if (list.length === 0 || list.length > 4) die(`lists ${list.length} posts; 1 to 4 are allowed`);

const seen = new Set<string>();
const handles = new Set<string>();
for (const [i, url] of list.entries()) {
  const n = i + 1;
  if (typeof url !== 'string') die(`post ${n} is not a string`);
  const m = STATUS.exec(url.trim());
  if (!m) die(`post ${n} is not an x.com status URL: ${url}`);
  const [, handle, id] = m;
  if (handle?.toLowerCase() === 'makefunai') die(`post ${n} is make.fun's own post, not a quote of it`);
  if (seen.has(id)) die(`post ${n} repeats status ${id}`);
  seen.add(id);

  if (handle) {
    handles.add(handle.toLowerCase());
    if (handle.toLowerCase() !== ACCOUNT) warn(`post ${n} is by @${handle}, not @${ACCOUNT}`);
  }
  const t = madeAt(id);
  if (t < WINDOW.opens || t >= WINDOW.closes) {
    warn(`post ${n} is from ${new Date(t).toISOString()}, outside ${new Date(WINDOW.opens).toISOString()} .. ${new Date(WINDOW.closes).toISOString()}`);
  }
}
if (handles.size > 1) warn(`posts come from ${[...handles].map((h) => '@' + h).join(', ')}; the house wants one account`);

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'POSTS.json'), raw);
