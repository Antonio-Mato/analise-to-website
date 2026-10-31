// Minimal static server for local preview — no dependencies.
// Usage: node tools/serve.mjs [root=.] [port=4173]
// Form submissions (POST) are answered with 501, so the contact form shows its
// honest "not sent" state during preview. It also serves the article writing page
// at /write/, and rebuilds the blog whenever a file in content/blog changes.
// It listens on this computer only, because the writing page can save files.
import { existsSync, watch } from 'node:fs';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildBlog } from './build-blog.mjs';
import { handleApi } from './writer/server.mjs';

const root = resolve(process.argv[2] || '.');
const port = Number(process.argv[3] || process.env.PORT || 4173);
const writerDir = fileURLToPath(new URL('writer', import.meta.url));
const articles = join(root, 'content', 'blog');
if (existsSync(articles)) {
  let timer;
  const rebuild = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      try {
        console.log(`Blog built: ${buildBlog(root)} article(s).`);
      } catch (error) {
        console.error(`Blog not built: ${error.message}`);
      }
    }, 150);
  };
  rebuild();
  watch(articles, rebuild);
}
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.md': 'text/plain; charset=utf-8'
};

createServer(async (req, res) => {
  let url, pathname;
  try {
    url = new URL(req.url, 'http://localhost');
    pathname = decodeURIComponent(url.pathname);
  } catch {
    res.writeHead(400).end('Bad request');
    return;
  }
  if (pathname.startsWith('/api/')) {
    await handleApi(req, res, url, root, port);
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(501, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: false, error: 'The local preview server does not process form submissions.' }));
    return;
  }
  // The writing page lives in tools/writer and is never part of the published site.
  const inWriter = /^\/write(\/|$)/.test(pathname);
  const base = inWriter ? writerDir : root;
  let file = normalize(join(base, inWriter ? pathname.slice('/write'.length) : pathname));
  if (file !== base && !file.startsWith(base + sep)) {
    res.writeHead(403).end('Forbidden');
    return;
  }
  try {
    if ((await stat(file)).isDirectory()) {
      if (!pathname.endsWith('/')) {
        res.writeHead(301, { Location: `${url.pathname}/` }).end();
        return;
      }
      file = join(file, 'index.html');
    }
    let body = await readFile(file);
    if (!inWriter && extname(file) === '.html') {
      body = body.toString().replace('</body>', '<script src="/write/bar.js" defer></script>\n</body>');
    }
    res.writeHead(200, {
      'Content-Type': types[extname(file).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-store'
    });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
  }
}).listen(port, '127.0.0.1', () => {
  console.log(`Site:         http://localhost:${port}`);
  console.log(`Writing page: http://localhost:${port}/write/`);
});
