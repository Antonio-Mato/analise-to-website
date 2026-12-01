// Rules the published pages and settings must keep. A change that breaks one of them would
// break the strict content security policy or reopen something the audit closed.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, sep } from 'node:path';
import { test } from 'node:test';
import { ROOT } from './helpers.mjs';

const read = file => readFileSync(join(ROOT, file), 'utf8');
const walk = dir => readdirSync(join(ROOT, dir), { recursive: true })
  .map(file => `${dir}/${file.split(sep).join('/')}`)
  .filter(file => statSync(join(ROOT, file)).isFile());

const pages = ['index.html', '404.html', 'aporrito.html', ...walk('enimerosi').filter(file => file.endsWith('.html'))];
const scripts = walk('assets/js');
const styles = walk('assets/css');
const headers = read('_headers');
const policy = headers.match(/Content-Security-Policy: (.+)/)[1];
const directive = name => policy.split('; ').find(part => part.startsWith(`${name} `));
// wrangler.jsonc allows // comments; only whole comment lines are used in it.
const wrangler = JSON.parse(read('wrangler.jsonc').replace(/^\s*\/\/.*$/gm, ''));

test('no page loads anything from a font service', () => {
  for (const file of [...pages, ...styles, ...scripts, 'contact.php', 'templates/page.html']) {
    assert.doesNotMatch(read(file), /fonts\.(googleapis|gstatic)\.com|fonts\.bunny\.net|use\.typekit/, file);
  }
});

test('the font is really here, under its licence', () => {
  const css = read('assets/css/site.css');
  for (const [, name] of css.matchAll(/url\("\.\.\/fonts\/([^"]+)"\)/g)) {
    assert.equal(readFileSync(join(ROOT, 'assets', 'fonts', name)).subarray(0, 4).toString('latin1'), 'wOF2', name);
  }
  assert.match(read('assets/fonts/OFL.txt'), /SIL OPEN FONT LICENSE/);
});

test('every font-family in the styles is the one font', () => {
  for (const file of styles) {
    for (const [, family] of read(file).matchAll(/font-family:\s*([^;}]+)/g)) {
      assert.match(family, /^(var\(--font\)|"Commissioner"|inherit)/, `${file}: ${family}`);
    }
  }
});

test('pages have no inline scripts, styles or event handlers', () => {
  for (const file of pages) {
    const html = read(file);
    assert.doesNotMatch(html, /<style[\s>]/, `${file}: <style>`);
    assert.doesNotMatch(html, /\sstyle="/, `${file}: style attribute`);
    assert.doesNotMatch(html, /\son[a-z]+\s*=\s*["']/, `${file}: event handler`);
    assert.doesNotMatch(html, /href\s*=\s*["']\s*javascript:/i, `${file}: javascript link`);
    for (const [, attributes] of html.matchAll(/<script\b([^>]*)>/g)) {
      assert.match(attributes, /\bsrc="|type="application\/ld\+json"/, `${file}: inline script`);
    }
  }
});

test('scripts write no inline styles or stored values into HTML', () => {
  for (const file of scripts) {
    const code = read(file);
    assert.doesNotMatch(code, /<style|style="|setAttribute\('style'/, file);
    assert.doesNotMatch(code, /\beval\(|new Function\(|document\.write\(/, file);
    // logo-intro.js builds its drawing only from the constants at the top of that file.
    if (file !== 'assets/js/logo-intro.js') assert.doesNotMatch(code, /(innerHTML|insertAdjacentHTML)[^;]*\$\{(?!icon\()/, `${file}: value written into HTML`);
  }
});

test('links that open a new tab cannot reach back to this page', () => {
  for (const file of pages) {
    for (const [tag] of read(file).matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)) assert.match(tag, /rel="[^"]*noopener/, tag);
  }
});

test('outside addresses in the pages are only the known ones', () => {
  const allowed = new Set(['analiseto.gr', 'schema.org', 'www.google.com', 'mail.google.com', 'outlook.live.com', 'www.linkedin.com', 'www.dpa.gr']);
  for (const file of pages) {
    for (const [, host] of read(file).matchAll(/(?:src|href|action|content)="https?:\/\/([^/"]+)/g)) assert.ok(allowed.has(host), `${file}: ${host}`);
  }
});

test('the content policy stays strict', () => {
  assert.doesNotMatch(policy, /unsafe-inline|unsafe-eval|\*/);
  assert.equal(directive('default-src'), "default-src 'none'");
  assert.equal(directive('script-src'), "script-src 'self' 'inline-speculation-rules'");
  assert.equal(directive('style-src'), "style-src 'self'");
  assert.equal(directive('font-src'), "font-src 'self'");
  assert.equal(directive('connect-src'), "connect-src 'self'");
  assert.equal(directive('form-action'), 'form-action mailto:');
  assert.equal(directive('frame-src'), undefined);
  assert.equal(directive('base-uri'), "base-uri 'none'");
  assert.equal(directive('frame-ancestors'), "frame-ancestors 'none'");
});

test('the other security headers are present', () => {
  assert.match(headers, /^\/\*$/m);
  assert.match(headers, /X-Content-Type-Options: nosniff/);
  assert.match(headers, /Referrer-Policy: strict-origin-when-cross-origin/);
  assert.match(headers, /Permissions-Policy: /);
  assert.ok(headers.split('\n').every(line => line.length <= 2000), 'Cloudflare\'s line limit');
});

test('only assets are cached for long, never a page', () => {
  assert.deepEqual(headers.split('\n').filter(line => /^\S/.test(line) && !line.startsWith('#')), ['/*', '/assets/*', '/llms.txt', '/llms-full.txt']);
  assert.equal(headers.match(/Cache-Control/g).length, 1);
  assert.match(headers, /\/assets\/\*\n\s+Cache-Control: public, max-age=31536000, immutable/);
});

// A route without /* covers only the home page: on 2026-12-01 the CSS and images came from the old
// site, as 404s. The test address is temporary, with the note in wrangler.jsonc.
test('every address of the domain reaches this site, and the test address is still on', () => {
  assert.deepEqual(wrangler.routes, [{ pattern: 'analiseto.gr/*', zone_name: 'analiseto.gr' }]);
  assert.equal(wrangler.workers_dev, true);
  assert.equal(wrangler.preview_urls, false);
});

test('only the sending address runs code; everything else is a plain file', () => {
  assert.equal(wrangler.assets.directory, './dist');
  assert.deepEqual(wrangler.assets.run_worker_first, ['/api/contact']);
  assert.equal(wrangler.assets.not_found_handling, '404-page');
  assert.equal(wrangler.assets.html_handling, 'none');
});

// Since 2026-12-01 the form opens the visitor's own email app, and the page sends nothing itself.
test('the form opens an email to the firm, and nothing on the page talks to a server', () => {
  const form = read('index.html').match(/<form[^>]*>/)[0];
  assert.match(form, /action="mailto:info@analiseto\.gr" method="post" enctype="text\/plain"/);
  for (const file of scripts) assert.doesNotMatch(read(file), /\bfetch\(|XMLHttpRequest|sendBeacon/, file);
});

test('the Turnstile secret is required by name, and no secret is written in the settings', () => {
  assert.deepEqual(wrangler.secrets.required, ['TURNSTILE_SECRET_KEY']);
  assert.deepEqual(Object.keys(wrangler.vars).sort(), ['MAIL_API', 'MAIL_FROM', 'MAIL_TO', 'SITE_ORIGINS']);
});

test('deploying runs the tests and the safe build first', () => {
  assert.match(wrangler.build.command, /node --test .*&& node tools\/build-dist\.mjs/);
});

test('local secrets and build output stay out of Git', () => {
  const ignored = read('.gitignore').split('\n');
  for (const entry of ['dist/', '.dev.vars*', '.env*', '.wrangler/']) assert.ok(ignored.includes(entry), entry);
});

test('no page loads a script from another address', () => {
  for (const file of pages) assert.doesNotMatch(read(file), /<script[^>]*src="(?:https?:)?\/\//, file);
  for (const file of scripts) assert.doesNotMatch(read(file), /createElement\('script'\)|challenges\.cloudflare\.com/, file);
});
