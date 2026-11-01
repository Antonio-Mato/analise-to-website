// Article text becomes HTML here, and the save command checks it before anything is stored.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { renderMarkdown } from '../tools/markdown.mjs';
import { copyProject, removeCopy } from './helpers.mjs';

const render = text => renderMarkdown(text, '../').html;

test('HTML typed into an article stays text', () => {
  const html = render('<script>alert(1)</script> <img src=x onerror=alert(1)>');
  assert.doesNotMatch(html, /<script|<img/);
  assert.match(html, /&lt;script&gt;/);
});

test('a link cannot break out of its attribute', () => {
  assert.doesNotMatch(render('[x](https://example.gr/"onclick="alert(1))'), /" onclick|"onclick=/);
});

test('allowed links work, and outside ones open safely', () => {
  assert.match(render('[a](https://example.gr/page)'), /href="https:\/\/example\.gr\/page" target="_blank" rel="noopener"/);
  assert.match(render('[a](mailto:info@analiseto.gr)'), /href="mailto:info@analiseto\.gr"/);
  assert.match(render('[a](tel:+302104810111)'), /href="tel:\+302104810111"/);
  assert.match(render('[a](#enotita-1)'), /href="#enotita-1"/);
  assert.match(render('[a](/enimerosi/index.html)'), /href="\.\.\/enimerosi\/index\.html"/);
  assert.match(render('[a](/#epikoinonia)'), /href="\.\.\/index\.html#epikoinonia"/);
});

test('dangerous or unknown link types stop the build', () => {
  for (const url of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'data:text/html,x', 'vbscript:x', 'file:///etc/passwd', '//attacker.example', 'other-page.html']) {
    assert.throws(() => render(`[a](${url})`), /not allowed/, url);
  }
});

test('images must be files on this site', () => {
  assert.match(render('![Γραφείο](/assets/img/blog/grafeio.jpg)'), /src="\.\.\/assets\/img\/blog\/grafeio\.jpg"/);
  for (const url of ['https://tracker.example/pixel.gif', '//tracker.example/p.gif', 'data:image/svg+xml,x', 'javascript:alert(1)']) {
    assert.throws(() => render(`![a](${url})`), /must be a file on this site/, url);
  }
});

test('saving an article with a refused link changes nothing', () => {
  const copy = copyProject();
  try {
    const database = join(copy, 'database', 'articles.db');
    const before = readFileSync(database);
    const file = join(copy, 'kako-arthro.md');
    writeFileSync(file, '---\ntitle: Δοκιμή\ndate: 2026-10-31\ncategory: Λογιστική\nexcerpt: Δοκιμή\n---\n\n[κλικ](javascript:alert(1))\n');
    const result = spawnSync(process.execPath, [join(copy, 'tools', 'articles.mjs'), 'save', file], { encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /kako-arthro\.md: The link/);
    assert.deepEqual(readFileSync(database), before);
  } finally {
    removeCopy(copy);
  }
});
