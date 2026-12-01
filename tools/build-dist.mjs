// Builds dist/, the only folder that goes online. A file reaches visitors only if it is
// listed in PUBLIC, so the database, tools, notes and anything added later stay private.
// It also prepares the pages for speed (see optimise). The source stays plain, so every
// page still works when opened straight from the folder.
// Usage: node tools/build-dist.mjs             (wrangler deploy runs it: see wrangler.jsonc)
//        node tools/build-dist.mjs --test-key  allows Cloudflare's test key, for local trials
import { createHash } from 'node:crypto';
import { cpSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, posix, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildBlog } from './build-blog.mjs';
import { HUB, PRIVACY } from './site-parts.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export const PUBLIC = ['index.html', '404.html', PRIVACY, HUB, 'assets', 'robots.txt', 'sitemap.xml', 'llms.txt', 'llms-full.txt', '_headers', '_redirects'];

// A second net under the list: files of these kinds are never meant for visitors.
const PRIVATE_FILE = /(^|\/)\.|\.(bak|db|env|log|map|md|mjs|php|sql)$/i;
const TEST_SITE_KEY = /data-sitekey="[123]x0{20}[A-Z]{2}"/;
const FIRST_FONTS = ['commissioner-greek.woff2', 'commissioner-latin.woff2']; // every page needs these two
const WORKER_STYLES = 'assets/css/site.css'; // worker/contact.js links this on its plain reply page
const PREFETCH = '<script type="speculationrules">{"prefetch":[{"where":{"href_matches":"/*"},"eagerness":"moderate"}]}</script>';

const listFiles = dir => readdirSync(dir, { recursive: true })
  .filter(file => statSync(join(dir, file)).isFile())
  .map(file => file.split(sep).join('/'));
const fingerprint = content => createHash('sha256').update(content).digest('hex').slice(0, 10);

// Only comments and spacing go: nothing that changes what a rule or a page means.
const smallerCss = css => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s*\n\s*/g, '\n').replace(/(?<=[{};])\n|\n(?=[{}])/g, '').trim();
const smallerHtml = html => html.replace(/<!--[\s\S]*?-->/g, '').replace(/^[ \t]+/gm, '').replace(/\n{2,}/g, '\n');
const smallerJs = js => js.replace(/^[ \t]*\/\*[^*]*(?:\*(?!\/)[^*]*)*\*\/[ \t]*$/gm, '').replace(/^[ \t]*\/\/.*$/gm, '').replace(/^[ \t]+/gm, '').replace(/\n{2,}/g, '\n').trim();

// One page address, whichever link leads to it: / rather than /index.html.
const cleanLinks = (html, page) => html.replace(/href="(?![a-z]+:)([^"#]*\.html)(#[^"]*)?"/g, (all, target, hash = '') => {
  const address = posix.normalize(posix.join(posix.dirname(`/${page}`), target)).replace(/index\.html$/, '');
  return `href="${address}${hash}"`;
});

// Each page gets one stylesheet and one script, named after their content, and every other
// file carries a version in its address. Browsers can then keep all of it for a year and
// still get a new file the moment one changes. Fonts are announced early so text is ready
// at first paint, except on the page with the opening animation, which hides the text
// for its first second anyway. Pages a visitor is about to open are fetched ahead.
function optimise(out, pages) {
  const read = file => readFileSync(join(out, file), 'utf8');
  const version = file => fingerprint(readFileSync(join(out, file)));
  const combined = new Set();

  const bundle = (html, tag, kind, prepare) => {
    const found = [...html.matchAll(tag)];
    if (!found.length) return html;
    const sources = found.map(match => `assets/${kind}/${match[2]}.${kind}`);
    sources.forEach(source => combined.add(source));
    const content = prepare(sources.map(read).join('\n'));
    const name = `assets/${kind}/page-${fingerprint(content)}.${kind}`;
    writeFileSync(join(out, name), content);
    return html.replace(tag, match => (match === found[0][0] ? match.replace(sources[0], name) : ''));
  };
  const versionedFonts = css => css.replace(/url\("\.\.\/((?:fonts|img)\/[^"]+)"\)/g, (all, file) => `url("../${file}?v=${version(`assets/${file}`)}")`);

  for (const page of pages) {
    // Comments never reach visitors, so markup waiting in one (the team photo) is not a file to version
    let html = read(page).replace(/<!--[\s\S]*?-->/g, '');
    html = bundle(html, /<link rel="stylesheet" href="((?:\.\.\/|\/)?)assets\/css\/([\w-]+)\.css">\n?/g, 'css', css => smallerCss(versionedFonts(css)));
    html = bundle(html, /<script src="((?:\.\.\/|\/)?)assets\/js\/([\w-]+)\.js" defer><\/script>\n?/g, 'js', smallerJs);
    html = html.replace(/((?:src|srcset|href)="(?:\.\.\/|\/)?|https:\/\/analiseto\.gr\/)(assets\/(?:img|js)\/[^"?#]+)"/g, (all, start, file) => (file.includes('/page-') ? all : `${start}${file}?v=${version(file)}"`));
    const fonts = FIRST_FONTS.map(font => `<link rel="preload" href="/assets/fonts/${font}?v=${version(`assets/fonts/${font}`)}" as="font" type="font/woff2" crossorigin>`).join('\n');
    if (!html.includes('<logo-intro')) html = html.replace('</title>', () => `</title>\n${fonts}`);
    html = html.replace('</head>', () => `${PREFETCH}\n</head>`);
    writeFileSync(join(out, page), smallerHtml(cleanLinks(html, page)));
  }
  const pagesText = pages.map(read).join('');
  for (const source of combined) if (source !== WORKER_STYLES && !pagesText.includes(source)) rmSync(join(out, source));
  writeFileSync(join(out, WORKER_STYLES), smallerCss(versionedFonts(read(WORKER_STYLES))));
}

export function buildDist(base = ROOT, { out = join(base, 'dist'), testKey = false } = {}) {
  const refuse = message => {
    rmSync(out, { recursive: true, force: true });
    throw new Error(message);
  };
  buildBlog(base);
  rmSync(out, { recursive: true, force: true });
  for (const name of PUBLIC) cpSync(join(base, name), join(out, name), { recursive: true });
  optimise(out, listFiles(out).filter(file => file.endsWith('.html')));
  const files = listFiles(out);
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
