// Builds dist/, the only folder that goes online. A file reaches visitors only if it is
// listed in PUBLIC, so the database, tools, notes and anything added later stay private.
// Usage: node tools/build-dist.mjs             (wrangler deploy runs it: see wrangler.jsonc)
//        node tools/build-dist.mjs --test-key  allows Cloudflare's test key, for local trials
import { cpSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildBlog } from './build-blog.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export const PUBLIC = ['index.html', '404.html', 'blog', 'assets', 'robots.txt', 'sitemap.xml', '_headers', '_redirects'];

// A second net under the list: files of these kinds are never meant for visitors.
const PRIVATE_FILE = /(^|\/)\.|\.(bak|db|env|log|map|md|mjs|php|sql)$/i;
const TEST_SITE_KEY = /data-sitekey="[123]x0{20}[A-Z]{2}"/;

export function buildDist(base = ROOT, { out = join(base, 'dist'), testKey = false } = {}) {
  const refuse = message => {
    rmSync(out, { recursive: true, force: true });
    throw new Error(message);
  };
  buildBlog(base);
  rmSync(out, { recursive: true, force: true });
  for (const name of PUBLIC) cpSync(join(base, name), join(out, name), { recursive: true });
  const files = readdirSync(out, { recursive: true }).filter(file => statSync(join(out, file)).isFile()).map(file => file.split(sep).join('/'));
  const leaked = files.filter(file => PRIVATE_FILE.test(file));
  if (leaked.length) refuse(`These must not go online: ${leaked.join(', ')}`);
  if (!testKey && TEST_SITE_KEY.test(readFileSync(join(out, 'index.html'), 'utf8'))) {
    refuse('index.html still has Cloudflare\'s test site key, which no real visitor could pass. Put the real one in data-sitekey first.');
  }
  return files.length;
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    console.log(`dist/ built: ${buildDist(ROOT, { testKey: process.argv.includes('--test-key') })} files.`);
  } catch (error) {
    console.error(`dist/ not built: ${error.message}`);
    process.exitCode = 1;
  }
}
