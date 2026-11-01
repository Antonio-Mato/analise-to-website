// Static generator, no dependencies. Turns the articles in database/articles.db into the
// Ενημέρωση pages in enimerosi/, the homepage's latest section and sitemap.xml.
// Usage: node tools/build-blog.mjs   (tools/articles.mjs runs it after every change)
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ArticlePage } from './article-page.mjs';
import { readArticles } from './articles.mjs';
import { renderMarkdown } from './markdown.mjs';
import { BRAND, FIRM_ID, HUB, SITE, articleAddress, breadcrumbs, esc, fill, greekDate, icon, page, postCard, sharedParts, updateRow } from './site-parts.mjs';

const HOME_COUNT = 4;
const newestDate = posts => posts.reduce((latest, post) => [post.date, post.updated || ''].reduce((a, b) => (b > a ? b : a), latest), '');

function indexPage(posts, parts) {
  const root = '../';
  const categories = [...new Set(posts.map(post => post.category))];
  const filters = categories.length < 2 ? '' : `<div class="filters" role="group" aria-label="Φιλτράρισμα ανά κατηγορία">
          <button class="filter" type="button" data-filter="" aria-pressed="true">Όλα</button>
          ${categories.map(name => `<button class="filter" type="button" data-filter="${esc(name)}" aria-pressed="false">${esc(name)}</button>`).join('\n          ')}
        </div>`;
  const [lead, ...rest] = posts;
  const feed = [
    ...(lead ? [postCard(lead, parts, root, { variant: 'featured', heading: 'h2' })] : []),
    ...rest.map(post => updateRow(post, parts, root))
  ].join('\n        ');
  const empty = '<p class="posts__empty">Οι πρώτες μας δημοσιεύσεις έρχονται σύντομα.</p>';
  const newest = newestDate(posts);
  const status = !newest ? '' : `<p class="blog-head__status">Τελευταία ενημέρωση: <time datetime="${newest}">${greekDate(newest)}</time></p>`;
  const description = 'Ενημέρωση για όλα όσα πρέπει να γνωρίζετε για τις τρέχουσες εξελίξεις στα φορολογικά και λογιστικά θέματα της επιχείρησής σας, από την ΑΜ Ανάλυσέ το.';
  const search = !posts.length ? '' : `<div class="search">
          ${icon('search')}
          <label class="visually-hidden" for="article-search">Αναζήτηση στην ενημέρωση</label>
          <input class="search__input" id="article-search" type="search" placeholder="Αναζήτηση στην ενημέρωση…" autocomplete="off" enterkeyhint="search">
        </div>`;
  const url = `${SITE}${HUB}/`;
  return page(parts, {
    root,
    path: `${HUB}/`,
    title: `Ενημέρωση: Φορολογικά & Λογιστικά Νέα | ${BRAND}`,
    description,
    type: 'website',
    pageFiles: 'blog',
    schema: {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'CollectionPage', name: 'Ενημέρωση', url, inLanguage: 'el', description, publisher: { '@id': FIRM_ID } },
        breadcrumbs(['Αρχική', SITE], ['Ενημέρωση', url])
      ]
    },
    main: fill(parts.templates.blog, { search, filters, status, feed: feed || empty, phoneIcon: icon('phone') })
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
  robots: 'noindex',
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
  const newest = newestDate(posts) || '2026-10-29';
  const entry = (path, date) => `  <url>\n    <loc>${SITE}${path}</loc>\n    <lastmod>${date}</lastmod>\n  </url>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[entry('', newest), entry(`${HUB}/`, newest), ...posts.map(post => entry(articleAddress(post), post.updated || post.date))].join('\n')}
</urlset>
`;
}

export function buildBlog(base = resolve(dirname(fileURLToPath(import.meta.url)), '..')) {
  const outDir = join(base, HUB), homePath = join(base, 'index.html');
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
