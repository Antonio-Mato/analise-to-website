// dist/ is what goes online, so these tests decide what the public can ever reach.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { after, before, test } from 'node:test';
import { buildDist } from '../tools/build-dist.mjs';
import { copyProject, removeCopy } from './helpers.mjs';

let base, dist, files;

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
  for (const file of ['index.html', '404.html', 'blog/index.html', 'robots.txt', 'sitemap.xml', '_headers', '_redirects', 'assets/css/site.css', 'assets/js/contact.js', 'assets/fonts/commissioner-greek.woff2', 'assets/fonts/OFL.txt']) {
    assert.ok(files.includes(file), file);
  }
  assert.ok(files.filter(file => /^blog\/.+\.html$/.test(file)).length > 1, 'article pages');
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

const withSiteKey = (copy, key) => {
  const page = join(copy, 'index.html');
  writeFileSync(page, readFileSync(page, 'utf8').replace(/data-sitekey="[^"]*"/, `data-sitekey="${key}"`));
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
