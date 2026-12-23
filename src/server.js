'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const {
  schema, presetNames, getPreset, validateParams,
  randomParams, blendParams, generate, batchSheet,
} = require('./index');

const INDEX_HTML = path.join(__dirname, '..', 'public', 'index.html');
const MAX_BODY = 64 * 1024;

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(body) });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(new Error('request body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('request body must be valid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function createServer() {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    try {
      if (req.method === 'GET' && url.pathname === '/') {
        const html = fs.readFileSync(INDEX_HTML, 'utf8');
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(html);
        return;
      }
      if (req.method === 'GET' && url.pathname === '/api/health') {
        sendJson(res, 200, { ok: true, service: 'hm4-studio' });
        return;
      }
      if (req.method === 'GET' && url.pathname === '/api/schema') {
        sendJson(res, 200, schema());
        return;
      }
      if (req.method === 'GET' && url.pathname === '/api/presets') {
        sendJson(res, 200, {
          presets: Object.fromEntries(presetNames().map((name) => [name, getPreset(name)])),
        });
        return;
      }
      if (req.method === 'POST' && url.pathname === '/api/generate') {
        const body = await readBody(req);
        const result = generate({ params: body.params, preset: body.preset, seed: body.seed, title: body.title });
        sendJson(res, 200, result);
        return;
      }
      if (req.method === 'POST' && url.pathname === '/api/random') {
        const body = await readBody(req);
        const seed = body.seed === undefined ? 'hm4' : String(body.seed);
        const params = randomParams(seed);
        sendJson(res, 200, { seed, params, ...generate({ params }) });
        return;
      }
      if (req.method === 'POST' && url.pathname === '/api/validate') {
        const body = await readBody(req);
        sendJson(res, 200, validateParams(body.params !== undefined ? body.params : body));
        return;
      }
      if (req.method === 'POST' && url.pathname === '/api/blend') {
        const body = await readBody(req);
        const blended = blendParams(body.a || {}, body.b || {}, body.t);
        sendJson(res, 200, { ...blended, ...generate({ params: blended.params }) });
        return;
      }
      if (req.method === 'POST' && url.pathname === '/api/batch') {
        const body = await readBody(req);
        const svg = batchSheet({ seed: body.seed, count: body.count, columns: body.columns });
        sendJson(res, 200, { svg });
        return;
      }
      sendJson(res, 404, { error: `not found: ${req.method} ${url.pathname}` });
    } catch (error) {
      sendJson(res, 400, { error: error.message });
    }
  });
}

function serve(options = {}) {
  const port = options.port === undefined ? 4173 : Number(options.port);
  const host = options.host || '127.0.0.1';
  const server = createServer();
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => resolve(server));
  });
}

module.exports = { createServer, serve };
