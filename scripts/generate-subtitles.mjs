#!/usr/bin/env node
/**
 * Generates Twi (Akan) subtitles for every NoorieX video.
 *
 *   npm run subtitles        (reads OPENAI_API_KEY and OPENAI_TRANSLATE_MODEL from .env)
 *
 * Pipeline per video: ffmpeg pulls the audio from Bunny CDN -> Whisper translates the speech
 * into timed English segments -> GPT translates the segments into Twi -> public/subtitles/tw/<guid>.vtt
 *
 * Options (env vars):
 *   ONLY=<guid or title text>   process matching videos only (for testing)
 *   LIMIT=<n>                   stop after n videos
 *   CONCURRENCY=<n>             videos processed in parallel (default 6)
 *   API_PARALLEL=<n>            max OpenAI requests in flight across all videos (default 10)
 *   OPENAI_TRANSLATE_MODEL      model used for English -> Twi (default gpt-4o)
 *   FORCE=1                     regenerate files that already exist
 *   RETRANSLATE=1               ignore cached Twi lines and translate again (e.g. after changing model)
 *
 * Safe to re-run: finished videos are skipped and the English transcript is cached in
 * scripts/.subtitle-cache so a failed translation never pays for transcription twice.
 * The API key is only used here on the Mac; it never goes into the website build.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const run = promisify(execFile);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'public', 'subtitles', 'tw');
const EN_DIR = path.join(ROOT, 'public', 'subtitles', 'en');
const CACHE_DIR = path.join(ROOT, 'scripts', '.subtitle-cache');
const MANIFEST = path.join(ROOT, 'src', 'data', 'subtitles.js');

if (fs.existsSync(path.join(ROOT, '.env'))) process.loadEnvFile(path.join(ROOT, '.env'));

const API_KEY = process.env.OPENAI_API_KEY;
const MODEL = process.env.OPENAI_TRANSLATE_MODEL || 'gpt-4o';
const ONLY = (process.env.ONLY || '').trim().toLowerCase();
const LIMIT = Number(process.env.LIMIT || 0);
const CONCURRENCY = Math.max(1, Number(process.env.CONCURRENCY || 6));
const API_PARALLEL = Math.max(1, Number(process.env.API_PARALLEL || 10));
const CHUNK_SECONDS = 600;
const FORCE = process.env.FORCE === '1';
const RETRANSLATE = process.env.RETRANSLATE === '1';
const MAX_UPLOAD_BYTES = 24 * 1024 * 1024;
const BATCH = 40;

const GUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

// Phrases Whisper invents over music or silence.
const HALLUCINATIONS = new Set([
  'you', 'thank you', 'thanks', 'thank you very much', 'thanks for watching', 'thank you for watching',
  'please subscribe', 'subscribe', 'like and subscribe', 'bye', 'bye bye',
]);

function isHallucination(text) {
  const t = String(text || '').toLowerCase().replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim();
  return !t || HALLUCINATIONS.has(t);
}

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

async function loadVideos() {
  const { CHALCHITRA } = await import(path.join(ROOT, 'src', 'data', 'content.js'));
  const byGuid = new Map();
  const walk = (node) => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (!node || typeof node !== 'object') return;
    if (typeof node.videoUrl === 'string') {
      const guid = (node.videoUrl.match(GUID_RE) || [])[0];
      if (guid && !byGuid.has(guid)) byGuid.set(guid, { guid, title: node.title || guid, url: node.videoUrl });
    }
    Object.values(node).forEach(walk);
  };
  walk(CHALCHITRA);
  return [...byGuid.values()];
}

async function fetchWithRetry(url, init, label) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, init());
    if (res.ok) return res;
    const body = await res.text();
    const retryable = res.status === 429 || res.status >= 500;
    if (!retryable || attempt >= 5) throw new Error(`${label}: HTTP ${res.status} ${body.slice(0, 300)}`);
    const wait = 2000 * 2 ** attempt;
    log(`${label}: HTTP ${res.status}, retrying in ${wait / 1000}s`);
    await new Promise((r) => setTimeout(r, wait));
  }
}

async function probeDuration(file) {
  const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]);
  return Number(stdout.trim()) || 0;
}

/** Extracts compact mono audio and cuts it into 10-minute parts so Whisper can transcribe them in parallel. */
async function extractAudio(video, workDir) {
  const audio = path.join(workDir, 'audio.m4a');
  const ffmpegArgs = [
    '-y', '-loglevel', 'error',
    '-rw_timeout', '30000000', '-reconnect', '1', '-reconnect_on_network_error', '1', '-reconnect_delay_max', '10',
    '-i', video.url, '-vn', '-ac', '1', '-ar', '16000', '-c:a', 'aac', '-b:a', '32k', audio,
  ];
  for (let attempt = 1; ; attempt++) {
    try {
      await run('ffmpeg', ffmpegArgs, { maxBuffer: 1 << 24, timeout: 10 * 60 * 1000, killSignal: 'SIGKILL' });
      break;
    } catch (e) {
      if (attempt >= 3) throw new Error(`audio download failed 3 times: ${e.killed ? 'timed out' : e.message.split('\n')[0]}`);
      log(`${video.title}: audio download stalled or failed, retry ${attempt + 1}/3`);
    }
  }
  const duration = await probeDuration(audio);
  if (duration <= CHUNK_SECONDS * 1.1 && fs.statSync(audio).size <= MAX_UPLOAD_BYTES) return [{ file: audio, offset: 0 }];

  await run('ffmpeg', ['-y', '-loglevel', 'error', '-i', audio, '-f', 'segment', '-segment_time', String(CHUNK_SECONDS), '-reset_timestamps', '1', '-c', 'copy', path.join(workDir, 'part%03d.m4a')]);
  const parts = fs.readdirSync(workDir).filter((f) => /^part\d+\.m4a$/.test(f)).sort();
  const out = [];
  let offset = 0;
  for (const p of parts) {
    const file = path.join(workDir, p);
    out.push({ file, offset });
    offset += await probeDuration(file);
  }
  return out;
}

async function whisperToEnglish(part) {
  const blob = await fs.openAsBlob(part.file, { type: 'audio/mp4' });
  const res = await apiSlot(() => fetchWithRetry('https://api.openai.com/v1/audio/translations', () => {
    const form = new FormData();
    form.append('file', blob, path.basename(part.file));
    form.append('model', 'whisper-1');
    form.append('response_format', 'verbose_json');
    return { method: 'POST', headers: { Authorization: `Bearer ${API_KEY}` }, body: form };
  }, 'whisper'));
  const data = await res.json();
  return (data.segments || [])
    .filter((s) => !(s.no_speech_prob > 0.6 && s.avg_logprob < -1) && !(s.compression_ratio > 2.4))
    .map((s) => ({ start: s.start + part.offset, end: s.end + part.offset, text: String(s.text || '').trim() }))
    .filter((s) => s.text && s.end > s.start);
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
            'You translate film subtitles from English into Twi (Asante Twi / Akan) as spoken in Ghana. '
            + 'The lines are consecutive dialogue from an Indian crime / thriller drama, so use the surrounding lines for context '
            + 'and translate the meaning, not word by word. '
            + 'Use natural, everyday spoken Twi with correct Twi letters (ɛ, ɔ). Keep each line short like a subtitle. '
            + 'Keep personal names and place names unchanged. Never merge, split, drop or reorder lines. '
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

/** Translates with retries; a batch that keeps coming back the wrong length is halved until it fits. */
async function translateSplitting(batch) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    try { return await translateBatch(batch); } catch (e) { log(`  ${e.message}`); }
  }
  if (batch.length === 1) return batch;
  const mid = Math.ceil(batch.length / 2);
  const [a, b] = await Promise.all([translateSplitting(batch.slice(0, mid)), translateSplitting(batch.slice(mid))]);
  return [...a, ...b];
}

async function translateAll(lines) {
  const batches = [];
  for (let i = 0; i < lines.length; i += BATCH) batches.push(lines.slice(i, i + BATCH));
  const results = await Promise.all(batches.map(translateSplitting));
  return results.flat();
}

function vttTime(sec) {
  const ms = Math.max(0, Math.round(sec * 1000));
  const h = String(Math.floor(ms / 3600000)).padStart(2, '0');
  const m = String(Math.floor((ms % 3600000) / 60000)).padStart(2, '0');
  const s = String(Math.floor((ms % 60000) / 1000)).padStart(2, '0');
  return `${h}:${m}:${s}.${String(ms % 1000).padStart(3, '0')}`;
}

function toVtt(segments, lines) {
  const cues = segments
    .map((s, i) => ({ ...s, line: lines[i] || s.text }))
    .filter((s) => !isHallucination(s.text))
    .map((s, n) => `${n + 1}\n${vttTime(s.start)} --> ${vttTime(s.end)}\n${s.line.replace(/-->/g, '→')}`);
  return `WEBVTT\n\n${cues.join('\n\n')}\n`;
}

function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; }
}

async function processVideo(video, index, total) {
  const outFile = path.join(OUT_DIR, `${video.guid}.vtt`);
  const enFile = path.join(EN_DIR, `${video.guid}.vtt`);
  const tag = `[${index + 1}/${total}] ${video.title}`;
  if (!FORCE && fs.existsSync(outFile) && fs.existsSync(enFile)) {
    log(`${tag}: already done`);
    return;
  }

  const enCache = path.join(CACHE_DIR, `${video.guid}.en.json`);
  const twCache = path.join(CACHE_DIR, `${video.guid}.tw.json`);
  let segments = readJson(enCache);

  if (!segments) {
    const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nooriex-sub-'));
    try {
      log(`${tag}: extracting audio`);
      const parts = await extractAudio(video, workDir);
      log(`${tag}: transcribing ${parts.length} part${parts.length > 1 ? 's' : ''} in parallel`);
      segments = (await Promise.all(parts.map(whisperToEnglish))).flat();
      fs.writeFileSync(enCache, JSON.stringify(segments));
    } finally {
      fs.rmSync(workDir, { recursive: true, force: true });
    }
  }

  if (!segments.length) {
    log(`${tag}: no speech found, skipped`);
    return;
  }

  let lines = RETRANSLATE ? null : readJson(twCache);
  if (!Array.isArray(lines) || lines.length !== segments.length) {
    log(`${tag}: translating ${segments.length} lines to Twi`);
    lines = await translateAll(segments.map((s) => s.text));
    fs.writeFileSync(twCache, JSON.stringify(lines));
  }

  fs.writeFileSync(outFile, toVtt(segments, lines));
  fs.writeFileSync(enFile, toVtt(segments, segments.map((s) => s.text)));
  log(`${tag}: saved Twi + English subtitles`);
}

/** Rewrites every .vtt from the cached transcripts and translations; makes no API calls. */
function rebuildFromCache() {
  let count = 0;
  for (const f of fs.readdirSync(CACHE_DIR).filter((name) => name.endsWith('.en.json'))) {
    const guid = f.slice(0, -'.en.json'.length);
    const segments = readJson(path.join(CACHE_DIR, f));
    const lines = readJson(path.join(CACHE_DIR, `${guid}.tw.json`));
    if (!Array.isArray(segments) || !segments.length || !Array.isArray(lines) || lines.length !== segments.length) continue;
    fs.writeFileSync(path.join(OUT_DIR, `${guid}.vtt`), toVtt(segments, lines));
    fs.writeFileSync(path.join(EN_DIR, `${guid}.vtt`), toVtt(segments, segments.map((s) => s.text)));
    count++;
  }
  log(`rebuilt Twi + English subtitles for ${count} videos from cache`);
}

function listGuids(dir) {
  return fs.existsSync(dir)
    ? fs.readdirSync(dir).filter((f) => f.endsWith('.vtt')).map((f) => f.slice(0, -4)).sort()
    : [];
}

function writeManifest() {
  const setOf = (guids) => `new Set([\n${guids.map((g) => `    '${g}',`).join('\n')}${guids.length ? '\n' : ''}  ])`;
  const tw = listGuids(OUT_DIR);
  const en = listGuids(EN_DIR);
  fs.writeFileSync(
    MANIFEST,
    `// Generated by scripts/generate-subtitles.mjs — Bunny video IDs that have public/subtitles/<lang>/<id>.vtt\n`
    + `export const SUBTITLES = {\n  tw: ${setOf(tw)},\n  en: ${setOf(en)},\n};\n`,
  );
  log(`manifest: ${tw.length} Twi / ${en.length} English subtitle files -> ${path.relative(ROOT, MANIFEST)}`);
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.mkdirSync(EN_DIR, { recursive: true });
  fs.mkdirSync(CACHE_DIR, { recursive: true });

  if (process.argv.includes('--manifest')) {
    writeManifest();
    return;
  }
  if (process.argv.includes('--from-cache')) {
    rebuildFromCache();
    writeManifest();
    return;
  }
  if (!API_KEY) {
    console.error('Set OPENAI_API_KEY in the .env file in the project folder, then run npm run subtitles again.');
    process.exit(1);
  }

  let videos = await loadVideos();
  if (ONLY) videos = videos.filter((v) => v.guid.toLowerCase() === ONLY || v.title.toLowerCase().includes(ONLY));
  if (LIMIT > 0) videos = videos.slice(0, LIMIT);
  log(`${videos.length} videos, translate model ${MODEL}, concurrency ${CONCURRENCY}`);

  const failed = [];
  const startedAt = Date.now();
  let next = 0;
  let finished = 0;
  const worker = async () => {
    while (next < videos.length) {
      const i = next++;
      try {
        await processVideo(videos[i], i, videos.length);
      } catch (e) {
        failed.push(videos[i].title);
        log(`[${i + 1}/${videos.length}] ${videos[i].title}: FAILED ${e.message}`);
      }
      finished++;
      const mins = (Date.now() - startedAt) / 60000;
      log(`progress ${finished}/${videos.length} done, ${mins.toFixed(1)} min elapsed`);
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  writeManifest();
  if (failed.length) {
    log(`${failed.length} failed (re-run the same command to retry): ${failed.join(', ')}`);
    process.exitCode = 1;
  }
}

main();
