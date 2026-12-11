#!/usr/bin/env node
/**
 * Translates existing English VTTs into Arabic captions for UAE Noorie X.
 *
 *   npm run subtitles:ar
 *
 * Uses public/subtitles/en/<guid>.vtt as source (no Whisper / audio download).
 * Writes public/subtitles/ar/<guid>.vtt and updates src/data/subtitles.js.
 *
 * Env:
 *   ONLY=<guid or title>   process matching files only
 *   LIMIT=<n>              stop after n files
 *   CONCURRENCY=<n>        parallel videos (default 4)
 *   API_PARALLEL=<n>       max OpenAI requests in flight (default 8)
 *   FORCE=1                regenerate existing Arabic files
 *   OPENAI_TRANSLATE_MODEL model (default gpt-4o)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EN_DIR = path.join(ROOT, 'public', 'subtitles', 'en');
const AR_DIR = path.join(ROOT, 'public', 'subtitles', 'ar');
const TW_DIR = path.join(ROOT, 'public', 'subtitles', 'tw');
const CACHE_DIR = path.join(ROOT, 'scripts', '.subtitle-cache');
const MANIFEST = path.join(ROOT, 'src', 'data', 'subtitles.js');

if (fs.existsSync(path.join(ROOT, '.env'))) process.loadEnvFile(path.join(ROOT, '.env'));

const API_KEY = process.env.OPENAI_API_KEY;
const MODEL = process.env.OPENAI_TRANSLATE_MODEL || 'gpt-4o';
const ONLY = (process.env.ONLY || '').trim().toLowerCase();
const LIMIT = Number(process.env.LIMIT || 0);
const CONCURRENCY = Math.max(1, Number(process.env.CONCURRENCY || 4));
const API_PARALLEL = Math.max(1, Number(process.env.API_PARALLEL || 8));
const FORCE = process.env.FORCE === '1';
const BATCH = 40;

function log(...args) {
  console.log(new Date().toISOString().slice(11, 19), ...args);
}

function limiter(max) {
  let active = 0;
  const queue = [];
  const next = () => {
    if (active >= max || !queue.length) return;
    active++;
    const { fn, resolve, reject } = queue.shift();
    fn().then(resolve, reject).finally(() => { active--; next(); });
  };
  return (fn) => new Promise((resolve, reject) => { queue.push({ fn, resolve, reject }); next(); });
}

const apiSlot = limiter(API_PARALLEL);

async function fetchWithRetry(url, init, label) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, init());
    if (res.ok) return res;
    const body = await res.text();
    if (res.status === 401 || res.status === 403) {
      throw new Error(`${label}: HTTP ${res.status} (API key rejected). Update OPENAI_API_KEY in .env and re-run.`);
    }
    const retryable = res.status === 429 || res.status >= 500;
    if (!retryable || attempt >= 5) throw new Error(`${label}: HTTP ${res.status} ${body.slice(0, 300)}`);
    const wait = 2000 * 2 ** attempt;
    log(`${label}: HTTP ${res.status}, retrying in ${wait / 1000}s`);
    await new Promise((r) => setTimeout(r, wait));
  }
}

/** Parse WEBVTT into cues with original timing strings preserved. */
function parseVtt(text) {
  const cues = [];
  const blocks = String(text || '').replace(/\r/g, '').trim().split(/\n\n+/);
  for (const block of blocks) {
    const lines = block.split('\n').filter((l) => l.length);
    if (!lines.length || lines[0].startsWith('WEBVTT')) continue;
    let i = 0;
    if (/^\d+$/.test(lines[0])) i = 1;
    const timing = lines[i] || '';
    const m = timing.match(/([\d:.]+)\s*-->\s*([\d:.]+)(.*)?/);
    if (!m) continue;
    const textLines = lines.slice(i + 1);
    if (!textLines.length) continue;
    cues.push({
      start: m[1],
      end: m[2],
      suffix: m[3] || '',
      text: textLines.join('\n'),
    });
  }
  return cues;
}

function toVtt(cues, lines) {
  const blocks = cues.map((c, i) => {
    const line = String(lines[i] ?? c.text).replace(/-->/g, '→').trim();
    return `${i + 1}\n${c.start} --> ${c.end}${c.suffix}\n${line}`;
  });
  return `WEBVTT\n\n${blocks.join('\n\n')}\n`;
}

async function translateBatch(lines) {
  const res = await apiSlot(() => fetchWithRetry('https://api.openai.com/v1/chat/completions', () => ({
    method: 'POST',
    headers: { Authorization: `Bearer ${API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: MODEL,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content:
            'You translate film subtitles from English into Modern Standard Arabic (فصحى) suitable for UAE viewers, '
            + 'with natural dialogue tone for an Indian crime / thriller drama. '
            + 'Use the surrounding lines for context and translate meaning, not word by word. '
            + 'Keep each line short like a subtitle. Keep personal names and place names unchanged. '
            + 'Never merge, split, drop or reorder lines. Use Arabic script only (no Latin transliteration). '
            + 'Reply with JSON only: {"lines": ["...", "..."]} containing exactly as many items as the input.',
        },
        { role: 'user', content: JSON.stringify({ count: lines.length, lines }) },
      ],
    }),
  }), 'translate'));
  const data = await res.json();
  const parsed = JSON.parse(data.choices?.[0]?.message?.content || '{}');
  if (!Array.isArray(parsed.lines) || parsed.lines.length !== lines.length) {
    throw new Error(`translation returned ${parsed.lines?.length ?? 'no'} lines for ${lines.length}`);
  }
  return parsed.lines.map((l) => String(l || '').trim());
}

async function translateSplitting(batch) {
  let lastErr;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try { return await translateBatch(batch); } catch (e) {
      lastErr = e;
      log(`  ${e.message}`);
      if (/HTTP 401|HTTP 403/.test(e.message)) throw e;
    }
  }
  if (batch.length === 1) throw lastErr || new Error('translation failed');
  const mid = Math.ceil(batch.length / 2);
  const [a, b] = await Promise.all([
    translateSplitting(batch.slice(0, mid)),
    translateSplitting(batch.slice(mid)),
  ]);
  return [...a, ...b];
}

async function translateAll(lines) {
  const batches = [];
  for (let i = 0; i < lines.length; i += BATCH) batches.push(lines.slice(i, i + BATCH));
  const results = await Promise.all(batches.map(translateSplitting));
  return results.flat();
}

function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; }
}

function listGuids(dir) {
  return fs.existsSync(dir)
    ? fs.readdirSync(dir).filter((f) => f.endsWith('.vtt')).map((f) => f.slice(0, -4)).sort()
    : [];
}

function writeManifest() {
  const setOf = (guids) => `new Set([\n${guids.map((g) => `    '${g}',`).join('\n')}${guids.length ? '\n' : ''}  ])`;
  const ar = listGuids(AR_DIR);
  const en = listGuids(EN_DIR);
  const tw = listGuids(TW_DIR);
  fs.writeFileSync(
    MANIFEST,
    `// Generated by scripts/generate-*-subtitles.mjs — Bunny video IDs that have public/subtitles/<lang>/<id>.vtt\n`
    + `export const SUBTITLES = {\n  ar: ${setOf(ar)},\n  en: ${setOf(en)},\n  tw: ${setOf(tw)},\n};\n`,
  );
  log(`manifest: ${ar.length} Arabic / ${en.length} English / ${tw.length} Twi -> ${path.relative(ROOT, MANIFEST)}`);
}

async function processFile(guid, index, total) {
  const enFile = path.join(EN_DIR, `${guid}.vtt`);
  const arFile = path.join(AR_DIR, `${guid}.vtt`);
  const tag = `[${index + 1}/${total}] ${guid}`;
  if (!FORCE && fs.existsSync(arFile)) {
    log(`${tag}: already done`);
    return;
  }

  const cues = parseVtt(fs.readFileSync(enFile, 'utf8'));
  if (!cues.length) {
    log(`${tag}: empty English VTT, skipped`);
    return;
  }

  const cacheFile = path.join(CACHE_DIR, `${guid}.ar.json`);
  let lines = FORCE ? null : readJson(cacheFile);
  if (!Array.isArray(lines) || lines.length !== cues.length) {
    log(`${tag}: translating ${cues.length} lines to Arabic`);
    lines = await translateAll(cues.map((c) => c.text));
    fs.writeFileSync(cacheFile, JSON.stringify(lines));
  }

  fs.writeFileSync(arFile, toVtt(cues, lines));
  log(`${tag}: saved Arabic subtitles`);
}

async function main() {
  if (process.argv.includes('--manifest')) {
    writeManifest();
    return;
  }
  if (!API_KEY) {
    console.error('Set OPENAI_API_KEY in .env, then run npm run subtitles:ar again.');
    process.exit(1);
  }
  if (!fs.existsSync(EN_DIR)) {
    console.error('No English subtitles found in public/subtitles/en');
    process.exit(1);
  }

  fs.mkdirSync(AR_DIR, { recursive: true });
  fs.mkdirSync(CACHE_DIR, { recursive: true });

  let guids = listGuids(EN_DIR);
  if (ONLY) guids = guids.filter((g) => g.toLowerCase().includes(ONLY) || g.toLowerCase() === ONLY);
  if (LIMIT > 0) guids = guids.slice(0, LIMIT);

  log(`${guids.length} English VTTs → Arabic, model ${MODEL}, concurrency ${CONCURRENCY}`);

  const failed = [];
  const startedAt = Date.now();
  let next = 0;
  let finished = 0;
  const worker = async () => {
    while (next < guids.length) {
      const i = next++;
      try {
        await processFile(guids[i], i, guids.length);
      } catch (e) {
        failed.push(guids[i]);
        log(`[${i + 1}/${guids.length}] ${guids[i]}: FAILED ${e.message}`);
      }
      finished++;
      const mins = (Date.now() - startedAt) / 60000;
      log(`progress ${finished}/${guids.length} done, ${mins.toFixed(1)} min elapsed`);
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  writeManifest();
  if (failed.length) {
    log(`${failed.length} failed (re-run to retry): ${failed.join(', ')}`);
    process.exitCode = 1;
  }
}

main();
