// The preview server, reached with raw requests so paths arrive exactly as written.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { connect, createServer } from 'node:net';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { copyProject, removeCopy } from './helpers.mjs';

let copy, server, port;

const freePort = () => new Promise(resolve => {
  const probe = createServer().listen(0, '127.0.0.1', () => {
    const { port: free } = probe.address();
    probe.close(() => resolve(free));
  });
});

const request = (path, { method = 'GET', host = `localhost:${port}` } = {}) => new Promise((resolve, reject) => {
  const socket = connect(port, '127.0.0.1');
  const chunks = [];
  socket.on('connect', () => socket.write(`${method} ${path} HTTP/1.1\r\nHost: ${host}\r\nConnection: close\r\n\r\n`));
  socket.on('data', chunk => chunks.push(chunk));
  socket.on('error', reject);
  socket.on('close', () => {
    const [head] = Buffer.concat(chunks).toString('latin1').split('\r\n\r\n');
    const [status, ...lines] = head.split('\r\n');
    resolve({
      status: Number(status.split(' ')[1]),
      headers: Object.fromEntries(lines.map(line => [line.slice(0, line.indexOf(':')).toLowerCase(), line.slice(line.indexOf(':') + 1).trim()]))
    });
  });
});

before(async () => {
  copy = copyProject();
  mkdirSync(join(copy, '.git'));
  writeFileSync(join(copy, '.git', 'config'), '[remote "origin"]');
  port = await freePort();
  server = spawn(process.execPath, [join(copy, 'tools', 'serve.mjs'), copy, String(port)], { stdio: 'pipe' });
  await new Promise((resolve, reject) => {
    server.stdout.on('data', chunk => { if (String(chunk).includes('Site:')) resolve(); });
    server.on('exit', () => reject(new Error('The preview server stopped.')));
  });
});

after(async () => {
  server.removeAllListeners('exit');
  await new Promise(resolve => {
    server.on('exit', resolve);
    server.kill();
  });
  removeCopy(copy);
});

test('the public site is served, with the live site\'s headers', async () => {
  for (const path of ['/', '/index.html', '/enimerosi/', '/enimerosi/index.html', '/assets/css/site.css', '/assets/fonts/commissioner-greek.woff2', '/robots.txt', '/sitemap.xml', '/404.html']) {
    assert.equal((await request(path)).status, 200, path);
  }
  const { headers } = await request('/');
  assert.match(headers['content-security-policy'], /default-src 'none'/);
  assert.equal(headers['x-content-type-options'], 'nosniff');
});

test('127.0.0.1 is accepted as well as localhost', async () => {
  assert.equal((await request('/', { host: `127.0.0.1:${port}` })).status, 200);
});

test('private files are not served', async () => {
  for (const path of ['/.git/config', '/database/articles.db', '/README.md', '/tools/serve.mjs', '/templates/page.html', '/.claude/launch.json', '/.gitignore', '/contact.php', '/worker/contact.js', '/tests/helpers.mjs', '/docs/security-audit.md', '/wrangler.jsonc', '/_headers', '/_redirects']) {
    assert.equal((await request(path)).status, 404, path);
  }
});

test('tricks with the path reach nothing private', async () => {
  for (const path of [
    '/enimerosi/..%2fdatabase/articles.db',
    '/assets/..%5cdatabase%5carticles.db',
    '/%2e%2e/%2e%2e/Windows/win.ini',
    '/..%2f..%2f..%2fWindows%2fwin.ini',
    '/index.html::$DATA',
    '/C:/Windows/win.ini',
    '/INDEX.HTML',
    '/assets./css/site.css',
    '/index.html%00.png'
  ]) {
    assert.equal((await request(path)).status, 404, path);
  }
});

test('a broken address is answered, not a crash', async () => {
  assert.equal((await request('/%')).status, 400);
  assert.equal((await request('/%ff')).status, 400);
  assert.equal((await request('/')).status, 200);
});

test('a request for another site\'s name is refused', async () => {
  for (const path of ['/', '/index.html', '/assets/js/site.js']) {
    assert.equal((await request(path, { host: 'attacker.example' })).status, 403, path);
  }
  assert.equal((await request('/', { host: 'localhost.attacker.example' })).status, 403);
});

test('form posts are answered honestly as not handled', async () => {
  assert.equal((await request('/api/contact', { method: 'POST' })).status, 501);
});
