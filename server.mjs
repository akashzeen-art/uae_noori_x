#!/usr/bin/env node
/**
 * Production server for UAE Noorie X.
 * Serves the built SPA and proxies /api/rss + /api/fetch (no billing APIs).
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PORT = Number(process.env.PORT || 5506);
const HOST = process.env.HOST || '0.0.0.0';

const here = path.dirname(fileURLToPath(import.meta.url));
const distDir = fs.existsSync(path.join(here, 'index.html')) ? here : path.join(here, 'dist');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.map': 'application/json',
  '.txt': 'text/plain; charset=utf-8',
  '.vtt': 'text/vtt; charset=utf-8',
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, headers);
  res.end(body);
}

async function proxyFetch(reqUrl, res) {
  const feedUrl = reqUrl.searchParams.get('url');
  if (!feedUrl) {
    send(res, 400, 'Missing url parameter');
    return;
  }

  try {
    const target = new URL(feedUrl);
    const response = await fetch(feedUrl, {
      headers: {
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,text/plain,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Referer: `${target.origin}/`,
      },
      redirect: 'follow',
    });

    if (!response.ok) {
      send(res, response.status, `Upstream HTTP ${response.status}`);
      return;
    }

    const text = await response.text();
    const contentType = response.headers.get('content-type') || 'text/plain; charset=utf-8';
    send(res, 200, text, {
      'Content-Type': contentType,
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=300',
    });
  } catch (err) {
    send(res, 502, String(err?.message || err));
  }
}

function safeFilePath(urlPath) {
  const decoded = decodeURIComponent(urlPath.split('?')[0]);
  const relative = decoded === '/' ? 'index.html' : decoded.replace(/^\/+/, '');
  const resolved = path.normalize(path.join(distDir, relative));
  if (!resolved.startsWith(distDir)) return null;
  return resolved;
}

function serveStatic(req, res, urlPath) {
  const filePath = safeFilePath(urlPath);
  if (!filePath) {
    send(res, 403, 'Forbidden');
    return;
  }

  fs.stat(filePath, (err, stats) => {
    const tryFile = !err && stats.isFile() ? filePath : path.join(distDir, 'index.html');
    fs.readFile(tryFile, (readErr, data) => {
      if (readErr) {
        send(res, 404, 'Not found');
        return;
      }
      const ext = path.extname(tryFile).toLowerCase();
      send(res, 200, data, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
      });
    });
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;

  if (pathname === '/api/rss' || pathname === '/api/fetch') {
    void proxyFetch(url, res);
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    send(res, 405, 'Method not allowed');
    return;
  }

  serveStatic(req, res, pathname);
});

server.listen(PORT, HOST, () => {
  console.log(`Noorie X listening on http://${HOST}:${PORT}`);
  console.log(`Serving ${distDir}`);
});
