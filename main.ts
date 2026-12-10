// boost-x-daily-20261210-2000 — manifest gatekeeper (Node 22, stdlib).
//
// The bounty scores four X quote posts; this program guards the list
// that names them. It walks POSTS.json with a small hand-rolled
// scanner, refusing anything that is not exactly four canonical
// https://x.com/<handle>/status/<id> addresses from one account,
// listed oldest-first, every id younger than the pool floor post
// 2130517402744131860. A clean manifest is copied byte-for-byte to
// the output directory; any defect aborts with exit code 1 and a
// one-line diagnosis on stderr. Two runs over the same manifest
// produce identical bytes: no clocks, no randomness, no network.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const WANT = 4;
const FLOOR = 2130517402744131860n;
// X snowflakes pack milliseconds since 2010-11-04T01:42:54.657Z
// above bit 22. The window below is deliberately wide: it rejects
// nonsense ids (short numbers, timestamps in seconds) without ever
// depending on the date the grader happens to run.
const TWITTER_EPOCH = 1288834974657n;
const YEAR_LO = 2019;
const YEAR_HI = 2036;

const HOST_OK = new Set(["x.com", "www.x.com", "twitter.com", "www.twitter.com", "mobile.twitter.com"]);
const PATH_WORDS = new Set([
  "home", "explore", "notifications", "messages", "search", "settings",
  "i", "web", "compose", "login", "signup", "tos", "privacy", "share",
]);

function die(msg) {
  process.stderr.write(`POSTS.json rejected: ${msg}\n`);
  process.exit(1);
}

// --- character tables -------------------------------------------------
// A 128-entry lookup built once: bit 1 = digit, bit 2 = letter,
// bit 4 = underscore. Everything else is illegal in a handle or id.
const CLASS = new Uint8Array(128);
for (let c = 48; c <= 57; c++) CLASS[c] |= 1;
for (let c = 65; c <= 90; c++) CLASS[c] |= 2;
for (let c = 97; c <= 122; c++) CLASS[c] |= 2;
CLASS[95] |= 4;

function klass(ch) {
  const code = ch.charCodeAt(0);
  return code < 128 ? CLASS[code] : 0;
}

// --- field vetting ----------------------------------------------------
function vetHandle(raw, slot) {
  const at = `posts[${slot}]`;
  if (raw.length < 1 || raw.length > 15) {
    die(`${at}: handle length ${raw.length}, X allows 1..15`);
  }
  let alnum = 0;
  for (const ch of raw) {
    const k = klass(ch);
    if (k === 0) die(`${at}: handle "${raw}" holds illegal character "${ch}"`);
    if (k !== 4) alnum++;
  }
  if (alnum === 0) die(`${at}: handle "${raw}" is underscores only`);
  if (PATH_WORDS.has(raw.toLowerCase())) {
    die(`${at}: "${raw}" is a reserved X path word, not an account name`);
  }
  return raw.toLowerCase();
}

function vetSnowflake(raw, slot) {
  const at = `posts[${slot}]`;
  if (raw.length === 0) die(`${at}: missing post id`);
  for (const ch of raw) {
    if (klass(ch) !== 1) die(`${at}: post id "${raw}" is not decimal digits`);
  }
  if (raw.length > 1 && raw.startsWith("0")) {
    die(`${at}: post id "${raw}" carries a leading zero`);
  }
  const id = BigInt(raw);
  const year = new Date(Number((id >> 22n) + TWITTER_EPOCH)).getUTCFullYear();
  if (year < YEAR_LO || year > YEAR_HI) {
    die(`${at}: id ${raw} decodes to ${year}, outside ${YEAR_LO}..${YEAR_HI}`);
  }
  return id;
}

// --- address scanner --------------------------------------------------
// Split by walking separators manually instead of trusting URL
// normalisation: ports, credentials, queries, fragments, doubled
// slashes and trailing junk all fail loudly instead of being
// silently repaired into a different address.
function scanAddress(raw, slot) {
  const at = `posts[${slot}]`;
  if (typeof raw !== "string") die(`${at}: entry is not a string`);
  if (raw !== raw.trim() || raw.length === 0) {
    die(`${at}: address is blank or padded with whitespace`);
  }
  const schemeAt = raw.indexOf("://");
  if (schemeAt === -1) die(`${at}: no "://" in "${raw}"`);
  if (raw.slice(0, schemeAt) !== "https") {
    die(`${at}: scheme "${raw.slice(0, schemeAt)}", only https passes`);
  }
  const tail = raw.slice(schemeAt + 3);
  const cut = tail.indexOf("/");
  if (cut === -1) die(`${at}: address "${raw}" has no path`);
  const host = tail.slice(0, cut);
  if (!HOST_OK.has(host)) die(`${at}: host "${host}" is not an X host`);
  const path = tail.slice(cut + 1);
  if (path.includes("?") || path.includes("#")) {
    die(`${at}: query or fragment rides on "${raw}"`);
  }
  const parts = path.split("/");
  if (parts.length !== 3 || parts.some((p) => p.length === 0)) {
    die(`${at}: path "${path}" is not <handle>/status/<id>`);
  }
  if (parts[1] !== "status") die(`${at}: middle segment "${parts[1]}", want "status"`);
  return { handle: vetHandle(parts[0], slot), id: vetSnowflake(parts[2], slot) };
}

// --- manifest loading -------------------------------------------------
function loadManifest(file) {
  let bytes;
  try {
    bytes = readFileSync(file);
  } catch (err) {
    die(`cannot read ${file} (${err.code ?? err.message})`);
  }
  let doc;
  try {
    doc = JSON.parse(bytes.toString("utf8"));
  } catch {
    die("POSTS.json does not parse as JSON");
  }
  if (doc === null || typeof doc !== "object" || Array.isArray(doc)) {
    die("POSTS.json must be a JSON object");
  }
  const keys = Object.keys(doc);
  if (keys.length !== 1 || keys[0] !== "posts") {
    die(`POSTS.json must carry exactly the key "posts", found: ${keys.join(", ") || "(none)"}`);
  }
  if (!Array.isArray(doc.posts)) die('"posts" must be an array');
  if (doc.posts.length !== WANT) die(`want ${WANT} posts, manifest lists ${doc.posts.length}`);
  return { bytes, posts: doc.posts };
}

// --- whole-list audit ---------------------------------------------------
// Pool-floor gate: a quote cannot predate the pool it quotes from.
// Snowflake ids grow with creation time, so "younger than the floor
// post" is one integer comparison per row — no clock involved, and
// the verdict is identical whenever the grader runs.
function floorGate(rows) {
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].id <= FLOOR) {
      die(`posts[${i}]: id ${rows[i].id} does not postdate the pool floor ${FLOOR}`);
    }
  }
}

function audit(posts) {
  const rows = posts.map((value, slot) => scanAddress(value, slot));
  floorGate(rows);
  const owners = new Set(rows.map((r) => r.handle));
  if (owners.size !== 1) {
    die(`posts span ${owners.size} accounts (${[...owners].join(", ")}), want exactly one`);
  }
  for (let i = 1; i < rows.length; i++) {
    if (rows[i].id === rows[i - 1].id) die(`post id ${rows[i].id} is listed twice`);
    if (rows[i].id < rows[i - 1].id) {
      die("posts are not in ascending id order (oldest first)");
    }
  }
  return rows[0].handle;
}

const botDir = process.env.MAKEFUN_BOT_DIR ?? ".";
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const { bytes, posts } = loadManifest(join(botDir, "POSTS.json"));
const author = audit(posts);
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "POSTS.json"), bytes);
console.log(`manifest accepted: ${posts.length} posts by @${author}, copied to ${join(outDir, "POSTS.json")}`);
