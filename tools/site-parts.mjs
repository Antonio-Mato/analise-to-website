// What every generated page is made of: the files in templates/, the header and footer
// taken from index.html, and the article cards. The header, footer and icons are read
// from index.html, so edits there reach the blog on the next build.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const SITE = 'https://analiseto.gr/';
export const BRAND = 'ΑΜ Ανάλυσέ το';
export const COMPANY = 'ΑΜ Ανάλυσέ το ΙΚΕ';
export const HUB = 'enimerosi'; // the folder and address of the Ενημέρωση pages
export const PRIVACY = 'aporrito.html'; // the privacy notice, at the site root
export const FIRM_ID = `${SITE}#firm`; // the firm as described in index.html's structured data
export const SHARE_IMAGE = `${SITE}assets/img/og-image.jpg`;

// The illustrations on each cover, from assets/img/art. Their places are in cards.css.
const SCENES = {
  report: ['chart', 'check', 'pct'],
  tax: ['receipt', 'pct', 'coins'],
  books: ['calc', 'coins', 'check'],
  start: ['receipt', 'chart', 'check']
};
const ART_SIZES = { chart: [340, 250], receipt: [150, 224], calc: [170, 230], coins: [200, 162], pct: [80, 80], check: [64, 64] };
const TONES = ['deep', 'brand', 'soft', 'sand'];
const CATEGORY_COVERS = {
  'Έναρξη επιχείρησης': ['deep', 'start'],
  'Λογιστική': ['soft', 'books'],
  'Φορολογικά': ['brand', 'tax'],
  'Διοίκηση επιχείρησης': ['sand', 'report'],
  'Μισθοδοσία': ['deep', 'start'],
  'Εταιρικές υποχρεώσεις': ['sand', 'report'],
  'Συμβουλευτική': ['deep', 'report']
};

export const esc = text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const icon = name => `<svg class="ico" aria-hidden="true"><use href="#i-${name}"/></svg>`;
export const greekDate = iso => new Date(`${iso}T00:00:00Z`).toLocaleDateString('el-GR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export const readTime = minutes => `${minutes} ${minutes === 1 ? 'λεπτό' : 'λεπτά'} ανάγνωσης`;
const jsonLd = data => JSON.stringify(data).replace(/</g, '\\u003c');

// Puts values into a template's {{places}}. A place with no value stops the build.
export const fill = (template, values) => template.replace(/\{\{(\w+)\}\}/g, (all, name) => {
  if (!(name in values)) throw new Error(`The template has no value for {{${name}}}.`);
  return values[name];
});

export function sharedParts(home, base) {
  const pick = (pattern, name) => {
    const found = home.match(pattern);
    if (!found) throw new Error(`index.html: could not find the ${name}.`);
    return found[found.length - 1];
  };
  const sprite = pick(/<svg class="sprite"[\s\S]*?<\/svg>/, 'icon sprite');
  const header = pick(/<header class="site-header"[\s\S]*?<\/header>/, 'site header');
  const footer = pick(/<footer class="site-footer">[\s\S]*?<\/footer>/, 'site footer');
  // Links lead to real .html files, so they also work when a page is opened from the folder.
  const relink = (html, root) => html
    .replace('class="to-top" href="#top"', 'class="to-top" href="#main"')
    .replace(/href="#enimerosi"/g, `href="${root}${HUB}/index.html"`)
    .replace(/href="(#(?!i-|main|footer-nav)[^"]*)"/g, (all, target) => `href="${root}index.html${target}"`)
    .replace(new RegExp(`href="${HUB}/`, 'g'), `href="${root}${HUB}/`)
    .replace(new RegExp(`href="${PRIVACY}"`, 'g'), `href="${root}${PRIVACY}"`)
    .replace(/src="assets\//g, `src="${root}assets/`);
  const template = name => readFileSync(join(base, 'templates', `${name}.html`), 'utf8').trimEnd();
  return {
    sprite,
    templates: Object.fromEntries(['page', 'article', 'blog', 'card', 'update', 'latest', 'not-found', 'privacy'].map(name => [name, template(name)])),
    header: (root, inBlog) => inBlog
      ? relink(header, root).replace(`class="nav__link" href="${root}${HUB}/index.html"`, `class="nav__link is-active" aria-current="true" href="${root}${HUB}/index.html"`)
      : relink(header, root),
    footer: root => relink(footer, root)
  };
}

// A new category gets a steady pick of cover colour and scene.
function coverLook(post) {
  const names = Object.keys(SCENES);
  const hash = [...(post.category || '')].reduce((sum, ch) => sum * 31 + ch.codePointAt(0) >>> 0, 7);
  return CATEGORY_COVERS[post.category] || [TONES[hash % TONES.length], names[hash % names.length]];
}

function cover(post, root) {
  if (post.cover) {
    return `<div class="post__cover cover"><img class="cover__img" src="${root}${esc(post.cover.replace(/^\//, ''))}" alt="" loading="lazy" decoding="async"></div>`;
  }
  const [tone, scene] = coverLook(post);
  const pieces = SCENES[scene].map(name => `<img class="cover__piece art-svg" src="${root}assets/img/art/${name}.svg" width="${ART_SIZES[name][0]}" height="${ART_SIZES[name][1]}" alt="" loading="lazy" decoding="async">`).join('');
  return `<div class="post__cover cover cover--${tone} cover--${scene}" aria-hidden="true"><div class="cover__art">${pieces}</div></div>`;
}

// The address of an article's page, from the site root.
export const articleAddress = post => `${HUB}/${post.slug}.html`;

// Where a card leads: a post on LinkedIn opens there in a new tab, an article is a page here.
const destination = (post, root) => post.link
  ? { href: esc(post.link), linkAttrs: ' target="_blank" rel="noopener"', linkNote: '<span class="visually-hidden"> (ανοίγει στο LinkedIn, σε νέα καρτέλα)</span>', readTime: 'Στο LinkedIn', more: 'Διαβάστε στο LinkedIn', arrowIcon: icon('arrow-up-right') }
  : { href: root + articleAddress(post), linkAttrs: '', linkNote: '', readTime: readTime(post.minutes), more: 'Διαβάστε περισσότερα', arrowIcon: icon('arrow') };

export const postCard = (post, parts, root, { variant = '', heading = 'h3' } = {}) => fill(parts.templates.card, {
  variant: variant ? ` post--${variant}` : '',
  slug: post.slug,
  minutes: post.minutes,
  category: esc(post.category),
  cover: cover(post, root),
  date: post.date,
  dateText: greekDate(post.date),
  heading,
  title: esc(post.title),
  excerpt: esc(post.excerpt),
  ...destination(post, root)
});

// A dated row in the Ενημέρωση feed: the date leads, the way a news list reads.
export function updateRow(post, parts, root) {
  const date = new Date(`${post.date}T00:00:00Z`);
  const part = options => date.toLocaleDateString('el-GR', { timeZone: 'UTC', ...options }).replace('.', '');
  return fill(parts.templates.update, {
    slug: post.slug,
    minutes: post.minutes,
    category: esc(post.category),
    date: post.date,
    day: part({ day: 'numeric' }),
    month: part({ month: 'short' }),
    year: part({ year: 'numeric' }),
    title: esc(post.title),
    excerpt: esc(post.excerpt),
    ...destination(post, root)
  });
}

export const breadcrumbs = (...steps) => ({
  '@type': 'BreadcrumbList',
  itemListElement: steps.map(([name, url], index) => ({ '@type': 'ListItem', position: index + 1, name, item: url }))
});

// The page around the content. pageFiles names the page's own .css and .js in assets/.
export const page = (parts, { root, path, title, description, type, schema, main, pageFiles, inBlog = true, robots = 'max-image-preview:large', themeColor = '#ffffff' }) => fill(parts.templates.page, {
  root,
  title: esc(title),
  description: esc(description),
  url: SITE + path,
  themeColor,
  type,
  brand: BRAND,
  robots,
  shareImage: SHARE_IMAGE,
  pageFiles,
  schema: jsonLd(schema),
  header: parts.header(root, inBlog),
  main,
  footer: parts.footer(root),
  sprite: parts.sprite
}) + '\n';
