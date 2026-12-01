// The files for search engines and AI assistants: the sitemap, robots.txt, llms.txt and llms-full.txt.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { ROOT } from './helpers.mjs';
import { readArticles } from '../tools/articles.mjs';
import { buildBlog } from '../tools/build-blog.mjs';
import { llmsFiles } from '../tools/llms.mjs';
import { copyProject, removeCopy } from './helpers.mjs';

const home = readFileSync(join(ROOT, 'index.html'), 'utf8');
const posts = readArticles(ROOT);
const files = llmsFiles(home, posts);
const [short, full] = [files['llms.txt'], files['llms-full.txt']];
const data = JSON.parse(home.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
const firm = data.find(item => item['@id']?.endsWith('#firm'));
const has = id => home.includes(`id="${id}"`);

test('llms.txt follows the format: a title, a summary, then lists of links', () => {
  const [title, , summary] = short.split('\n');
  assert.equal(title, `# ${firm.name}`);
  assert.equal(summary, `> ${firm.description}`);
  assert.equal(short.match(/^# /gm).length, 1);
  for (const part of short.split(/^## .+$/m).slice(1)) {
    for (const line of part.trim().split('\n')) assert.match(line, /^- \[[^\]]+\]\(https:\/\/[^\s)]+\): \S/, line);
  }
});

test('both files give the firm\'s details as the page does', () => {
  for (const file of [short, full]) {
    for (const detail of [firm.telephone, firm.email, firm.address.streetAddress, firm.address.postalCode, firm.address.addressLocality, ...firm.sameAs]) assert.ok(file.includes(detail), detail);
  }
});

test('every service is listed once, with a link to its place on the page', () => {
  for (const { itemOffered: { name } } of firm.hasOfferCatalog.itemListElement) {
    const listed = [...short.matchAll(/^- \[([^\]]+)\]\(https:\/\/analiseto\.gr\/#(svc-[\w-]+)\): (.+)$/gm)].filter(([, service]) => service === name);
    assert.equal(listed.length, 1, name);
    assert.ok(has(listed[0][2]), listed[0][2]);
    assert.ok(full.includes(`#### ${name}`) || full.includes('### HR'), name);
  }
});

test('links to this site lead to a page or a part of it that exists', () => {
  const known = new Set(['', 'enimerosi/', 'aporrito.html', 'llms-full.txt']);
  for (const [, path, , id] of `${short}\n${full}`.matchAll(/\(https:\/\/analiseto\.gr\/([^\s)#]*)(#([\w-]+))?\)/g)) {
    assert.ok(known.has(path), path);
    if (id) assert.ok(has(id), id);
  }
});

test('llms-full.txt has every question and answer, word for word', () => {
  for (const { name, acceptedAnswer: { text } } of data.find(item => item['@type'] === 'FAQPage').mainEntity) {
    assert.ok(full.includes(`### ${name}`), name);
    assert.ok(full.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').includes(text), text.slice(0, 60));
  }
});

test('only what a visitor reads is there: no tags, controls, hidden words or the stand-in photo', () => {
  for (const file of [short, full]) {
    assert.doesNotMatch(file, /<[a-z/!]|&[a-z]+;|undefined|\[object|ανοίγει σε νέα καρτέλα|Ζητήστε πληροφορίες|Η ομάδα της ΑΜ/);
    assert.doesNotMatch(file, /\n{3,}| $/m);
  }
});

test('a page with a part taken off still builds', () => {
  const smaller = home.replace(/<section class="careers"[\s\S]*?<\/section>/, '');
  assert.doesNotMatch(llmsFiles(smaller, posts)['llms-full.txt'], /^## Καριέρα/m);
  assert.deepEqual(llmsFiles('<p>not the homepage</p>', posts), {});
});

test('the build writes the files and a sitemap of exactly the pages to be indexed', () => {
  const copy = copyProject();
  try {
    buildBlog(copy);
    assert.equal(readFileSync(join(copy, 'llms.txt'), 'utf8'), short);
    const sitemap = readFileSync(join(copy, 'sitemap.xml'), 'utf8');
    const onSite = posts.filter(post => !post.link).map(post => `https://analiseto.gr/enimerosi/${post.slug}.html`);
    assert.deepEqual([...sitemap.matchAll(/<loc>([^<]+)/g)].map(([, address]) => address), ['https://analiseto.gr/', 'https://analiseto.gr/enimerosi/', 'https://analiseto.gr/aporrito.html', ...onSite]);
    const tomorrow = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
    for (const [, date] of sitemap.matchAll(/<lastmod>([^<]+)/g)) assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(date) && date <= tomorrow, date);
    assert.match(sitemap, /^<\?xml version="1\.0" encoding="UTF-8"\?>\n<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  } finally {
    removeCopy(copy);
  }
});

test('robots.txt lets every crawler in and names the sitemap', () => {
  const robots = readFileSync(join(ROOT, 'robots.txt'), 'utf8');
  assert.match(robots, /^User-agent: \*\nAllow: \/$/m);
  assert.doesNotMatch(robots, /Disallow|noindex/i);
  assert.match(robots, /^Sitemap: https:\/\/analiseto\.gr\/sitemap\.xml$/m);
});

test('the old site\'s addresses lead to a part of the page that exists, however Greek is spelled', () => {
  const rules = readFileSync(join(ROOT, '_redirects'), 'utf8').split('\n').filter(line => line && !line.startsWith('#')).map(line => line.split(' '));
  for (const [, to] of rules.filter(([, to]) => to.startsWith('/#'))) assert.ok(has(to.slice(2)), to);
  for (const name of ['επικοινωνία', 'η-εταιρία', 'υπηρεσίες', 'καρριέρα']) {
    const big = encodeURIComponent(name);
    for (const path of [big, big.toLowerCase()]) for (const end of ['', '/']) assert.ok(rules.some(([from, , status]) => from === `/${path}${end}` && status === '301'), `/${path}${end}`);
  }
});

test('the sitemaps of the old site lead to this one, and a second name serves it', () => {
  const rules = readFileSync(join(ROOT, '_redirects'), 'utf8').split(/\r?\n/);
  for (const name of ['sitemap_index', 'wp-sitemap', 'page-sitemap', 'post-sitemap', 'category-sitemap', 'author-sitemap']) assert.ok(rules.includes(`/${name}.xml /sitemap.xml 301`), name);
  assert.ok(rules.includes('/sitemap-pages.xml /sitemap.xml 200'));
});
