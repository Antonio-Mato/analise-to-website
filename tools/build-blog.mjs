// Static blog generator, no dependencies. Turns the articles in database/articles.db into
// the pages in blog/, the homepage's "latest articles" section and sitemap.xml.
// Usage: node tools/build-blog.mjs   (tools/articles.mjs runs it after every change)
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ArticlePage } from './article-page.mjs';
import { readArticles } from './articles.mjs';
import { renderMarkdown } from './markdown.mjs';
import { BRAND, COMPANY, SITE, articleAddress, esc, fill, icon, page, postCard, sharedParts } from './site-parts.mjs';

const HOME_COUNT = 4;

function indexPage(posts, parts) {
  const root = '../';
  const categories = [...new Set(posts.map(post => post.category))];
  const filters = categories.length < 2 ? '' : `<div class="filters" role="group" aria-label="Φιλτράρισμα ανά κατηγορία">
          <button class="filter" type="button" data-filter="" aria-pressed="true">Όλα</button>
          ${categories.map(name => `<button class="filter" type="button" data-filter="${esc(name)}" aria-pressed="false">${esc(name)}</button>`).join('\n          ')}
        </div>`;
  const cards = posts.map((post, i) => postCard(post, parts, root, { variant: i === 0 ? 'featured' : '', heading: 'h2' })).join('\n        ');
  const empty = '<p class="posts__empty">Τα πρώτα μας άρθρα έρχονται σύντομα.</p>';
  const description = 'Άρθρα και οδηγοί για λογιστικά και φορολογικά θέματα, εξηγημένα με απλά λόγια από την ΑΜ Ανάλυσέ το.';
  const search = !posts.length ? '' : `<div class="search">
          ${icon('search')}
          <label class="visually-hidden" for="article-search">Αναζήτηση άρθρων</label>
          <input class="search__input" id="article-search" type="search" placeholder="Αναζήτηση άρθρων…" autocomplete="off" enterkeyhint="search">
        </div>`;
  return page(parts, {
    root,
    path: 'blog/',
    title: `Άρθρα | ${BRAND}`,
    description,
    type: 'website',
    pageFiles: 'blog',
    schema: { '@context': 'https://schema.org', '@type': 'Blog', name: `Άρθρα | ${BRAND}`, url: `${SITE}blog/`, inLanguage: 'el', description, publisher: { '@type': 'Organization', name: COMPANY, url: SITE } },
    main: fill(parts.templates.blog, { search, filters, cards: cards || empty })
  });
}

// Shown for any unknown address, at any depth, so its links start from the site root.
const notFoundPage = parts => page(parts, {
  root: '/',
  path: '404.html',
  title: `Η σελίδα δεν βρέθηκε | ${BRAND}`,
  description: 'Η σελίδα που ζητήσατε δεν υπάρχει.',
  type: 'website',
  pageFiles: 'blog',
  inBlog: false,
  schema: { '@context': 'https://schema.org', '@type': 'WebPage', name: `Η σελίδα δεν βρέθηκε | ${BRAND}`, inLanguage: 'el' },
  main: fill(parts.templates['not-found'], { root: '/' })
});

function homeSection(posts, parts) {
  if (!posts.length) return '<!-- blog:latest --><!-- /blog:latest -->';
  const [lead, ...rest] = posts.slice(0, HOME_COUNT);
  return fill(parts.templates.latest, {
    arrowIcon: icon('arrow'),
    lead: postCard(lead, parts, '', { variant: 'lead' }),
    rest: rest.map(post => postCard(post, parts, '', { variant: 'row' })).join('\n        ')
  });
}

function sitemap(posts) {
  const newest = posts.reduce((latest, post) => (post.date > latest ? post.date : latest), '2026-10-29');
  const entry = (path, date) => `  <url>\n    <loc>${SITE}${path}</loc>\n    <lastmod>${date}</lastmod>\n  </url>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[entry('', newest), entry('blog/', newest), ...posts.map(post => entry(articleAddress(post), post.updated || post.date))].join('\n')}
</urlset>
`;
}

export function buildBlog(base = resolve(dirname(fileURLToPath(import.meta.url)), '..')) {
  const outDir = join(base, 'blog'), homePath = join(base, 'index.html');
  const home = readFileSync(homePath, 'utf8');
  const parts = sharedParts(home, base);
  const posts = readArticles(base);
  for (const post of posts) {
    Object.assign(post, renderMarkdown(post.body, '../'));
    post.minutes = Math.max(1, Math.round(post.body.split(/\s+/).filter(Boolean).length / 200));
  }
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'index.html'), indexPage(posts, parts));
  for (const post of posts) new ArticlePage(post, posts, parts).write(base);
  writeFileSync(homePath, home.replace(/<!-- blog:latest[\s\S]*?<!-- \/blog:latest -->/, () => homeSection(posts, parts)));
  writeFileSync(join(base, 'sitemap.xml'), sitemap(posts));
  writeFileSync(join(base, '404.html'), notFoundPage(parts));
  return posts.length;
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    console.log(`Blog built: ${buildBlog()} article(s).`);
  } catch (error) {
    console.error(`Blog not built: ${error.message}`);
    process.exitCode = 1;
  }
}
