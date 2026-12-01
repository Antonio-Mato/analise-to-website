// Static generator, no dependencies. Turns the articles in database/articles.db into the
// Ενημέρωση pages in enimerosi/, the homepage's latest section, sitemap.xml and the files for
// AI assistants (llms.txt and llms-full.txt).
// Usage: node tools/build-blog.mjs   (tools/articles.mjs runs it after every change)
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ArticlePage } from './article-page.mjs';
import { readArticles } from './articles.mjs';
import { llmsFiles } from './llms.mjs';
import { renderMarkdown } from './markdown.mjs';
import { BRAND, FIRM_ID, HUB, PRIVACY, SITE, articleAddress, breadcrumbs, fill, greekDate, icon, page, postCard, sharedParts, updateRow } from './site-parts.mjs';

const HOME_COUNT = 4;
const PRIVACY_UPDATED = '2026-12-01'; // change with every edit to templates/privacy.html
// Change with every visible edit to index.html. Google uses the sitemap's dates only while they
// stay accurate, and nothing else in it, so there are no priorities or frequencies.
const HOME_UPDATED = '2026-12-01';
const later = (a, b) => (a > b ? a : b);
const newestDate = posts => posts.reduce((latest, post) => [post.date, post.updated || ''].reduce((a, b) => (b > a ? b : a), latest), '');

function indexPage(posts, parts) {
  const root = '../';
  const [lead, ...rest] = posts;
  const feed = [
    ...(lead ? [postCard(lead, parts, root, { variant: 'featured', heading: 'h2' })] : []),
    ...rest.map(post => updateRow(post, parts, root))
  ].join('\n        ');
  const empty = '<p class="posts__empty">Οι πρώτες μας δημοσιεύσεις έρχονται σύντομα.</p>';
  const newest = newestDate(posts);
  const status = !newest ? '' : `<p class="blog-head__status">Τελευταία ενημέρωση: <time datetime="${newest}">${greekDate(newest)}</time></p>`;
  const description = 'Ενημέρωση για όλα όσα πρέπει να γνωρίζετε για τις τρέχουσες εξελίξεις στα φορολογικά και λογιστικά θέματα της επιχείρησής σας, από την ΑΜ Ανάλυσέ το.';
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
    main: fill(parts.templates.blog, { status, feed: feed || empty, phoneIcon: icon('phone'), externalIcon: icon('arrow-up-right') })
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

// The privacy notice, in the article layout, at the site root.
const privacyPage = parts => page(parts, {
  root: '',
  path: PRIVACY,
  title: `Πολιτική απορρήτου | ${BRAND}`,
  description: 'Πώς η ΑΜ Ανάλυσέ το χρησιμοποιεί και προστατεύει τα στοιχεία που της δίνετε μέσω του ιστότοπου.',
  type: 'website',
  pageFiles: 'article',
  inBlog: false,
  themeColor: '#0b4a50',
  schema: {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebPage', name: 'Πολιτική απορρήτου', url: SITE + PRIVACY, inLanguage: 'el', dateModified: PRIVACY_UPDATED, publisher: { '@id': FIRM_ID } },
      breadcrumbs(['Αρχική', SITE], ['Πολιτική απορρήτου', SITE + PRIVACY])
    ]
  },
  main: fill(parts.templates.privacy, { updated: PRIVACY_UPDATED, updatedText: greekDate(PRIVACY_UPDATED) })
});

function homeSection(posts, parts) {
  if (!posts.length) return '<!-- blog:latest --><!-- /blog:latest -->';
  return fill(parts.templates.latest, {
    arrowIcon: icon('arrow'),
    externalIcon: icon('arrow-up-right'),
    cards: posts.slice(0, HOME_COUNT).map(post => postCard(post, parts, '')).join('\n        ')
  });
}

function sitemap(posts, onSite) {
  const newest = newestDate(posts) || '2026-10-29';
  const entry = (path, date) => `  <url>\n    <loc>${SITE}${path}</loc>\n    <lastmod>${date}</lastmod>\n  </url>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[entry('', later(HOME_UPDATED, newest)), entry(`${HUB}/`, newest), entry(PRIVACY, PRIVACY_UPDATED), ...onSite.map(post => entry(articleAddress(post), post.updated || post.date))].join('\n')}
</urlset>
`;
}

export function buildBlog(base = resolve(dirname(fileURLToPath(import.meta.url)), '..')) {
  const outDir = join(base, HUB), homePath = join(base, 'index.html');
  const home = readFileSync(homePath, 'utf8');
  const parts = sharedParts(home, base);
  const posts = readArticles(base);
  const onSite = posts.filter(post => !post.link); // a LinkedIn post is read on LinkedIn
  for (const post of posts) post.minutes = 0;
  for (const post of onSite) {
    Object.assign(post, renderMarkdown(post.body, '../'));
    post.minutes = Math.max(1, Math.round(post.body.split(/\s+/).filter(Boolean).length / 200));
  }
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'index.html'), indexPage(posts, parts));
  for (const post of onSite) new ArticlePage(post, onSite, parts).write(base);
  writeFileSync(homePath, home.replace(/<!-- blog:latest[\s\S]*?<!-- \/blog:latest -->/, () => homeSection(posts, parts)));
  for (const [file, text] of Object.entries(llmsFiles(home, posts))) writeFileSync(join(base, file), text);
  writeFileSync(join(base, 'sitemap.xml'), sitemap(posts, onSite));
  writeFileSync(join(base, '404.html'), notFoundPage(parts));
  writeFileSync(join(base, PRIVACY), privacyPage(parts));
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
