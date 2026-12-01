// Minimal static server for local preview — no dependencies.
// Usage: node tools/serve.mjs [root=.] [port=4173]
// Serves only what would go online, only to this computer, with the live site's headers.
// Nothing on the site posts to it, and a POST is answered with 501. The blog is built once at the start;
// after that tools/articles.mjs rebuilds it whenever the articles change.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, relative, resolve, sep } from 'node:path';
import { buildBlog } from './build-blog.mjs';
import { PUBLIC } from './build-dist.mjs';

const root = resolve(process.argv[2] || '.');
const port = Number(process.argv[3] || process.env.PORT || 4173);
try {
  console.log(`Blog built: ${buildBlog(root)} article(s).`);
} catch (error) {
  console.error(`Blog not built: ${error.message}`);
}
// Only the rules for every file (the /* block): the others are for single files online.
const siteHeaders = Object.fromEntries((await readFile(join(root, '_headers'), 'utf8')).match(/^\/\*\n((?:[ \t]+.*\n)+)/m)[1].split('\n')
  .filter(line => /^\s+[\w-]+:/.test(line) && !line.includes('Cache-Control'))
  .map(line => [line.slice(0, line.indexOf(':')).trim(), line.slice(line.indexOf(':') + 1).trim()]));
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
  // Another site can point its own name at this address, but it cannot fake this header.
  if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || '')) {
    res.writeHead(403).end('Forbidden');
    return;
  }
  let url, pathname;
  try {
    url = new URL(req.url, 'http://localhost');
    pathname = decodeURIComponent(url.pathname);
  } catch {
    res.writeHead(400).end('Bad request');
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(501, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: false, error: 'The local preview server does not process form submissions.' }));
    return;
  }
  let file = normalize(join(root, pathname));
  const [top] = relative(root, file).split(sep);
  if (pathname.includes(':') || (top && (!PUBLIC.includes(top) || top.startsWith('_')))) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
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
    const body = await readFile(file);
    res.writeHead(200, {
      ...siteHeaders,
      'Content-Type': types[extname(file).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-store'
    });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
  }
}).listen(port, '127.0.0.1', () => {
  console.log(`Site: http://localhost:${port}`);
});
