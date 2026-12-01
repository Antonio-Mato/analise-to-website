// dist/ is what goes online, so these tests decide what the public can ever reach.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, posix, sep } from 'node:path';
import { after, before, test } from 'node:test';
import { Script } from 'node:vm';
import { buildDist } from '../tools/build-dist.mjs';
import { copyProject, removeCopy } from './helpers.mjs';

let base, dist, files;
const pages = () => files.filter(file => file.endsWith('.html'));

before(() => {
  base = copyProject();
  dist = join(base, 'dist');
  buildDist(base, { testKey: true });
  files = readdirSync(dist, { recursive: true }).filter(file => statSync(join(dist, file)).isFile()).map(file => file.split(sep).join('/'));
});

after(() => removeCopy(base));

test('private folders and files never reach dist', () => {
  for (const name of ['database', 'tools', 'templates', 'tests', 'worker', 'docs', '.claude', '.git', 'README.md', 'contact.php', 'wrangler.jsonc', '.gitignore', '.gitattributes']) {
    assert.equal(existsSync(join(dist, name)), false, name);
  }
});

test('no file kind that is private exists anywhere in dist', () => {
  assert.deepEqual(files.filter(file => /(^|\/)\.|\.(bak|db|env|log|map|md|mjs|php|sql)$/i.test(file)), []);
});

test('everything the site needs is there', () => {
  for (const file of ['index.html', '404.html', 'aporrito.html', 'enimerosi/index.html', 'robots.txt', 'sitemap.xml', '_headers', '_redirects', 'assets/img/og-image.jpg', 'assets/fonts/commissioner-greek.woff2', 'assets/fonts/OFL.txt']) {
    assert.ok(files.includes(file), file);
  }
});

test('the firm\'s LinkedIn posts open on LinkedIn, in a new tab, and get no page or sitemap entry here', () => {
  const hub = readFileSync(join(dist, 'enimerosi/index.html'), 'utf8');
  const links = [...hub.matchAll(/<a href="(https:\/\/www\.linkedin\.com\/posts\/[^"]+)"([^>]*)>/g)];
  assert.ok(links.length > 0, 'posts on the Ενημέρωση page');
  for (const [, , attributes] of links) assert.match(attributes, /target="_blank" rel="noopener"/);
  assert.equal(files.some(file => /^enimerosi\/linkedin-/.test(file)), false);
  assert.doesNotMatch(readFileSync(join(dist, 'sitemap.xml'), 'utf8'), /linkedin/);
});

test('each page loads one stylesheet and one deferred script, named after their content', () => {
  for (const file of pages()) {
    const html = readFileSync(join(dist, file), 'utf8');
    const named = /assets\/(?:css|js)\/page-[0-9a-f]{10}\.(?:css|js)$/;
    const styles = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(match => match[1]);
    const scripts = [...html.matchAll(/<script src="([^"]+)" defer>/g)].map(match => match[1]);
    assert.equal(styles.length, 1, file);
    assert.equal(scripts.length, 1, file);
    assert.match(styles[0], named);
    assert.match(scripts[0], named);
  }
});

test('what the form\'s plain reply page links to is there', () => {
  const links = [...readFileSync(join(base, 'worker', 'contact.js'), 'utf8').matchAll(/href="\/(assets\/[^"]+)"/g)].map(match => match[1]);
  assert.ok(links.length > 0);
  for (const file of links) assert.ok(files.includes(file), file);
});

test('the smaller scripts are still valid', () => {
  for (const file of files.filter(name => name.endsWith('.js'))) assert.doesNotThrow(() => new Script(readFileSync(join(dist, file), 'utf8')), file);
});

test('every file a page or stylesheet points to exists', () => {
  const stylesheets = files.filter(file => file.endsWith('.css'));
  for (const file of [...pages(), ...stylesheets]) {
    const text = readFileSync(join(dist, file), 'utf8');
    const pointers = [...text.matchAll(/(?:src|srcset|href)="([^"]+)"|url\("(\.\.[^"]+)"\)/g)].map(match => match[1] || match[2]);
    for (const pointer of pointers.filter(target => !/^(#|[a-z]+:|\/\/)/.test(target))) {
      const path = pointer.replace(/[?#].*$/, '');
      const target = path.startsWith('/') ? path.slice(1) : posix.normalize(posix.join(posix.dirname(file), path));
      assert.ok(files.includes(target) || files.includes(posix.join(target, 'index.html')) || target === '', `${file}: ${pointer}`);
    }
  }
});

test('files that are kept for a year carry a version in their address', () => {
  for (const file of pages()) {
    const html = readFileSync(join(dist, file), 'utf8');
    for (const [, pointer] of html.matchAll(/(?:src|srcset|href)="([^"]*assets\/[^"]+)"/g)) {
      assert.match(pointer, /\?v=[0-9a-f]{10}$|\/page-[0-9a-f]{10}\.(?:css|js)$/, `${file}: ${pointer}`);
    }
    for (const [, pointer] of html.matchAll(/https:\/\/analiseto\.gr\/(assets\/[^"]+)/g)) {
      assert.match(pointer, /\?v=[0-9a-f]{10}$/, `${file}: ${pointer}`);
    }
  }
  const css = files.filter(file => file.endsWith('.css')).map(file => readFileSync(join(dist, file), 'utf8')).join('');
  for (const [, pointer] of css.matchAll(/url\("(\.\.[^"]+)"\)/g)) assert.match(pointer, /\?v=[0-9a-f]{10}$/, pointer);
});

test('the fonts announced early are the very files the styles ask for', () => {
  for (const file of pages().filter(name => name !== 'index.html')) {
    const html = readFileSync(join(dist, file), 'utf8');
    const css = readFileSync(join(dist, html.match(/<link rel="stylesheet" href="\/?(?:\.\.\/)?([^"]+)"/)[1]), 'utf8');
    const announced = [...html.matchAll(/<link rel="preload" href="([^"]+)" as="font"/g)].map(match => match[1]);
    assert.equal(announced.length, 2, file);
    for (const font of announced) assert.ok(css.includes(`url("..${font.replace('/assets', '')}")`), `${file}: ${font}`);
  }
  assert.doesNotMatch(readFileSync(join(dist, 'index.html'), 'utf8'), /as="font"/, 'the opening animation hides the text at first');
});

test('the hero photo is announced before any script or stylesheet, and the page then asks for the same file', () => {
  const html = readFileSync(join(dist, 'index.html'), 'utf8');
  const version = file => createHash('sha256').update(readFileSync(join(dist, file))).digest('hex').slice(0, 10);
  const tall = `assets/img/hero-desk-tall.webp?v=${version('assets/img/hero-desk-tall.webp')}`;
  const wide = `assets/img/hero-desk.webp?v=${version('assets/img/hero-desk.webp')}`;
  for (const link of [`<link rel="preload" as="image" href="${tall}" media="(max-width: 699.98px)">`, `<link rel="preload" as="image" href="${wide}" media="(min-width: 700px)">`]) {
    assert.ok(html.includes(link), link);
    assert.ok(html.indexOf(link) < html.indexOf('<script'));
    assert.ok(html.indexOf(link) < html.indexOf('<link rel="stylesheet"'));
  }
  assert.ok(html.includes(`<source media="(max-width: 699.98px)" srcset="${tall}">`), 'phones');
  assert.ok(html.includes(`<img class="hero__photo" src="${wide}"`), 'larger screens');
});

test('a page has one address, so links never end in index.html', () => {
  for (const file of pages()) assert.doesNotMatch(readFileSync(join(dist, file), 'utf8'), /href="[^"]*index\.html/, file);
});

test('the only inline script is the rule that fetches the next page ahead', () => {
  for (const file of pages()) {
    const html = readFileSync(join(dist, file), 'utf8');
    const inline = [...html.matchAll(/<script\b([^>]*)>/g)].map(match => match[1]).filter(attributes => !/\bsrc="|type="application\/ld\+json"/.test(attributes));
    assert.deepEqual(inline, [' type="speculationrules"'], file);
  }
});

test('search engines get one title, one headline and a share image on every page', () => {
  for (const file of pages()) {
    const html = readFileSync(join(dist, file), 'utf8');
    assert.equal(html.match(/<title>/g).length, 1, file);
    assert.equal(html.match(/<h1\b/g).length, 1, file);
    assert.match(html, /<meta name="description" content="[^"]{30,}"/, file);
    assert.match(html, /<meta property="og:image" content="https:\/\/analiseto\.gr\/assets\/img\/og-image\.jpg\?v=/, file);
    assert.match(html, /<meta name="robots" content="/, file);
  }
  assert.match(readFileSync(join(dist, '404.html'), 'utf8'), /<meta name="robots" content="noindex"/);
});

test('structured data is valid JSON on every page, and the page says what the data says', () => {
  const answers = text => text.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
  for (const file of pages()) {
    for (const [, json] of readFileSync(join(dist, file), 'utf8').matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) JSON.parse(json);
  }
  const home = readFileSync(join(dist, 'index.html'), 'utf8');
  const data = JSON.parse(home.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const faq = data['@graph'].find(item => item['@type'] === 'FAQPage').mainEntity;
  const shown = [...home.matchAll(/<details class="faq__item"><summary>(.*?)<svg[\s\S]*?<p>(.*?)<\/p><\/details>/g)].map(([, question, answer]) => [question, answers(answer)]);
  assert.deepEqual(faq.map(item => [item.name, item.acceptedAnswer.text]), shown);
});

test('the old addresses are gone from the pages, and sent on by the redirects', () => {
  assert.equal(files.some(file => file.startsWith('blog/')), false);
  for (const file of [...pages(), 'sitemap.xml']) assert.doesNotMatch(readFileSync(join(dist, file), 'utf8'), /href="[^"]*\/blog\/|<loc>[^<]*\/blog\//, file);
});

test('removed articles leave no trace online', () => {
  const pages = files.filter(file => file.endsWith('.html') || file.endsWith('.xml')).map(file => readFileSync(join(dist, file), 'utf8')).join('');
  assert.doesNotMatch(pages, /lorem-ipsum/i);
  assert.equal(files.some(file => /lorem/i.test(file)), false);
});

test('nothing secret-looking is in dist', () => {
  const text = files.filter(file => !/\.(woff2|png)$/.test(file)).map(file => readFileSync(join(dist, file), 'utf8')).join('\n');
  assert.doesNotMatch(text, /TURNSTILE_SECRET_KEY|RESEND_API_KEY|\bre_[A-Za-z0-9]{20,}|BEGIN [A-Z ]*PRIVATE KEY/);
  assert.doesNotMatch(text, /1x0000000000000000000000000000000AA/, 'a Turnstile test secret');
});

test('markup waiting in a comment, like the team photo before it exists, never stops the build', () => {
  const copy = copyProject();
  try {
    const page = join(copy, 'index.html');
    writeFileSync(page, readFileSync(page, 'utf8').replace('</main>', '<!-- <img src="assets/img/not-there-yet.webp" alt=""> --></main>'));
    buildDist(copy, { testKey: true });
    assert.doesNotMatch(readFileSync(join(copy, 'dist', 'index.html'), 'utf8'), /not-there-yet/);
  } finally {
    removeCopy(copy);
  }
});

test('a new file at the top of the project stays private by default', () => {
  const copy = copyProject();
  try {
    writeFileSync(join(copy, 'notes-for-the-accountant.txt'), 'private');
    buildDist(copy, { testKey: true });
    assert.equal(existsSync(join(copy, 'dist', 'notes-for-the-accountant.txt')), false);
  } finally {
    removeCopy(copy);
  }
});

test('a private kind of file inside a public folder stops the build', () => {
  const copy = copyProject();
  try {
    mkdirSync(join(copy, 'assets', 'old'));
    writeFileSync(join(copy, 'assets', 'old', 'backup.sql'), 'private');
    assert.throws(() => buildDist(copy, { testKey: true }), /must not go online: assets\/old\/backup\.sql/);
    assert.equal(existsSync(join(copy, 'dist')), false);
  } finally {
    removeCopy(copy);
  }
});

// The form has had no spam check since 2026-12-01. The guard stays in case it returns.
const withSiteKey = (copy, key) => {
  const page = join(copy, 'index.html');
  writeFileSync(page, readFileSync(page, 'utf8').replace(/ data-sitekey="[^"]*"/, '').replace('<form ', `<form data-sitekey="${key}" `));
};

test('Cloudflare\'s test keys cannot reach the live site', () => {
  const copy = copyProject();
  try {
    for (const key of ['1x00000000000000000000AA', '1x00000000000000000000BB', '2x00000000000000000000AB', '3x00000000000000000000FF']) {
      withSiteKey(copy, key);
      assert.throws(() => buildDist(copy), /test site key/, key);
      assert.equal(existsSync(join(copy, 'dist')), false, key);
    }
  } finally {
    removeCopy(copy);
  }
});

test('a real site key builds', () => {
  const copy = copyProject();
  try {
    withSiteKey(copy, '0x4AAAAAAAexampleRealKey');
    assert.ok(buildDist(copy) > 10);
  } finally {
    removeCopy(copy);
  }
});
