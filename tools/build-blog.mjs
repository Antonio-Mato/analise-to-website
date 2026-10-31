// Static blog generator, no dependencies. Turns content/blog/*.md into the blog
// pages, the homepage's "latest articles" section and sitemap.xml.
// Usage: node tools/build-blog.mjs   (tools/serve.mjs also runs it on every change)
// The header, footer, icons, fonts and cover art are read from index.html, so
// edits there reach the blog on the next build.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SITE = 'https://analiseto.gr/';
const BRAND = 'ΑΜ Ανάλυσέ το';
const COMPANY = 'ΑΜ Ανάλυσέ το ΙΚΕ';
const HOME_COUNT = 4;
const RELATED_COUNT = 3;

// Cover scenes: [hero illustration piece, x%, y%, width%, rotation in degrees].
const SCENES = {
  report: [['chart', 15, 19, 56, -2], ['check', 66, 58, 13, 0], ['pct', 8, 11, 12, -10]],
  tax: [['receipt', 29, 13, 26, -6], ['pct', 57, 16, 16, 8], ['coins', 52, 52, 30, 0]],
  books: [['calc', 27, 16, 26, -8], ['coins', 49, 44, 33, 0], ['check', 62, 17, 12, 0]],
  start: [['receipt', 44, 11, 25, 7], ['chart', 11, 34, 44, -3], ['check', 62, 60, 14, 0]]
};
const TONES = ['deep', 'brand', 'soft', 'sand'];
const CATEGORY_COVERS = {
  'Έναρξη επιχείρησης': ['deep', 'start'],
  'Λογιστική': ['soft', 'books'],
  'Φορολογικά': ['brand', 'tax'],
  'Διοίκηση επιχείρησης': ['sand', 'report']
};

const esc = text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const icon = name => `<svg class="ico" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const greekDate = iso => new Date(`${iso}T00:00:00Z`).toLocaleDateString('el-GR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const readTime = minutes => `${minutes} ${minutes === 1 ? 'λεπτό' : 'λεπτά'} ανάγνωσης`;
const jsonLd = data => JSON.stringify(data).replace(/</g, '\\u003c');

/* ---------- Articles ---------- */

function readPost(path, slug) {
  if (!/^[a-z0-9-]+$/.test(slug)) throw new Error(`${slug}.md: use only Latin lowercase letters, numbers and hyphens in the file name (it becomes the URL).`);
  const raw = readFileSync(path, 'utf8').replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  const parts = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!parts) throw new Error(`${slug}.md: the article must start with the --- details block.`);
  const details = Object.fromEntries(parts[1].split('\n').filter(line => line.includes(':')).map(line => {
    const colon = line.indexOf(':');
    return [line.slice(0, colon).trim(), line.slice(colon + 1).trim()];
  }));
  const draft = details.draft === 'true';
  for (const key of draft ? ['title', 'date'] : ['title', 'date', 'category', 'excerpt']) {
    if (!details[key]) throw new Error(`${slug}.md: "${key}" is missing from the details block.`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(details.date)) throw new Error(`${slug}.md: write the date as YYYY-MM-DD.`);
  return { ...details, slug, draft, featured: details.featured === 'true', source: parts[2] };
}

// Every article in content/blog, drafts included, in display order.
export function readPosts(base) {
  const sourceDir = join(base, 'content', 'blog');
  if (!existsSync(sourceDir)) throw new Error('content/blog was not found.');
  return readdirSync(sourceDir)
    .filter(file => file.endsWith('.md') && !file.startsWith('_'))
    .map(file => readPost(join(sourceDir, file), file.slice(0, -3)))
    .sort((a, b) => Number(b.featured) - Number(a.featured) || b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
}

export const knownCategories = posts => [...new Set([...Object.keys(CATEGORY_COVERS), ...posts.map(post => post.category).filter(Boolean)])];

// The Markdown subset articles need: headings, paragraphs, bold, italic, links,
// lists, quotes, images and dividers. "/" links are made relative to the site root.
// A backslash keeps a character literal: \* in text, or at the start of a line
// that would otherwise begin a list, heading or quote.
export function renderMarkdown(source, root) {
  const inline = text => esc(text.replace(/\\\*/g, ''))
    .replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (all, label, url) => {
      if (/^javascript:/i.test(url)) return label;
      const external = /^https?:/i.test(url) ? ' target="_blank" rel="noopener"' : '';
      return `<a href="${url.startsWith('/') ? root + url.slice(1) : url}"${external}>${label}</a>`;
    })
    .replace(//g, '*');
  const startsBlock = line => /^(#{1,3}\s|>|[-*]\s|\d+\.\s|!\[|-{3,}\s*$|\*{3,}\s*$)/.test(line);
  const lines = source.split('\n'), html = [], toc = [];
  for (let i = 0; i < lines.length;) {
    const line = lines[i];
    const heading = line.match(/^(#{1,3})\s+(.+)$/), image = line.match(/^!\[(.*?)\]\((\S+?)\)\s*$/);
    if (!line.trim()) {
      i++;
    } else if (heading) {
      const text = inline(heading[2].trim());
      if (heading[1].length < 3) {
        toc.push({ id: `enotita-${toc.length + 1}`, text });
        html.push(`<h2 id="${toc[toc.length - 1].id}">${text}</h2>`);
      } else {
        html.push(`<h3>${text}</h3>`);
      }
      i++;
    } else if (/^(-{3,}|\*{3,})\s*$/.test(line)) {
      html.push('<hr>');
      i++;
    } else if (image) {
      const src = image[2].startsWith('/') ? root + image[2].slice(1) : image[2];
      html.push(`<figure><img src="${esc(src)}" alt="${esc(image[1])}" loading="lazy" decoding="async">${image[1] ? `<figcaption>${esc(image[1])}</figcaption>` : ''}</figure>`);
      i++;
    } else if (line.startsWith('>')) {
      const quote = [];
      while (i < lines.length && lines[i].startsWith('>')) quote.push(lines[i++].replace(/^>\s?/, ''));
      html.push(`<blockquote><p>${inline(quote.join(' '))}</p></blockquote>`);
    } else if (/^([-*]|\d+\.)\s+/.test(line)) {
      const ordered = /^\d/.test(line), marker = ordered ? /^\d+\.\s+/ : /^[-*]\s+/, items = [];
      while (i < lines.length && marker.test(lines[i])) items.push(lines[i++].replace(marker, ''));
      const tag = ordered ? 'ol' : 'ul';
      html.push(`<${tag}>${items.map(item => `<li>${inline(item)}</li>`).join('')}</${tag}>`);
    } else {
      const text = [];
      do text.push(lines[i++].trim().replace(/^\\(?=[-#>!\d])/, '')); while (i < lines.length && lines[i].trim() && !startsBlock(lines[i]));
      html.push(`<p>${inline(text.join(' '))}</p>`);
    }
  }
  return { html: html.join('\n'), toc };
}

/* ---------- Shared parts, taken from index.html ---------- */

function sharedParts(home) {
  const pick = (pattern, name) => {
    const found = home.match(pattern);
    if (!found) throw new Error(`index.html: could not find the ${name}.`);
    return found[found.length - 1];
  };
  const sprite = pick(/<svg class="sprite"[\s\S]*?<\/svg>/, 'icon sprite');
  const header = pick(/<header class="site-header"[\s\S]*?<\/header>/, 'site header');
  const footer = pick(/<footer class="site-footer">[\s\S]*?<\/footer>/, 'site footer');
  const fonts = pick(/<link rel="preconnect"[\s\S]*?family=Commissioner[^>]*>/, 'font links');
  const relink = (html, root) => html
    .replace(/href="#arthra"/g, `href="${root}blog/"`)
    .replace(/href="(?!#i-)(#[^"]*|blog\/[^"]*)"/g, (all, target) => `href="${root}${target}"`)
    .replace(/src="assets\//g, `src="${root}assets/`);
  const art = name => pick(new RegExp(`piece--${name}"[\\s\\S]*?(<svg class="art-svg"[\\s\\S]*?</svg>)`), `${name} illustration`);
  return {
    sprite, fonts, art,
    header: root => relink(header, root).replace(`class="nav__link" href="${root}blog/"`, `class="nav__link is-active" aria-current="true" href="${root}blog/"`),
    footer: root => relink(footer, root)
  };
}

// The cover an article would get, for the writing page's live preview.
export const coverPreview = (post, base) => cover(post, sharedParts(readFileSync(join(base, 'index.html'), 'utf8')), '/');

function cover(post, parts, root, extra = '') {
  const classes = `post__cover cover ${extra}`.trim();
  if (post.cover) {
    return `<div class="${classes}"><img class="cover__img" src="${root}${esc(post.cover.replace(/^\//, ''))}" alt=""${extra ? '' : ' loading="lazy"'} decoding="async"></div>`;
  }
  const names = Object.keys(SCENES);
  const hash = [...(post.category || '')].reduce((sum, ch) => sum * 31 + ch.codePointAt(0) >>> 0, 7);
  const [tone, scene] = CATEGORY_COVERS[post.category] || [TONES[hash % TONES.length], names[hash % names.length]];
  const pieces = SCENES[scene].map(([name, x, y, width, rotate]) =>
    `<div class="cover__piece" style="--x:${x}%;--y:${y}%;--w:${width}%;--r:${rotate}deg">${parts.art(name)}</div>`).join('');
  return `<div class="${classes} cover--${tone}" aria-hidden="true"><svg class="cover__root" viewBox="0 0 520 200" focusable="false"><path d="M10 120 44 104l52 86 74-178h340"/></svg><div class="cover__art">${pieces}</div></div>`;
}

function postCard(post, parts, root, { variant = '', heading = 'h3' } = {}) {
  const compact = variant === 'row';
  return `<article class="post${variant ? ` post--${variant}` : ''}" data-category="${esc(post.category)}" data-reveal>
          ${cover(post, parts, root)}
          <div class="post__body">
            <p class="post__meta"><span class="post__cat">${esc(post.category)}</span><time datetime="${post.date}">${greekDate(post.date)}</time>${compact ? '' : `<span>${readTime(post.minutes)}</span>`}</p>
            <${heading} class="post__title"><a href="${root}blog/${post.slug}/">${esc(post.title)}</a></${heading}>
            ${compact ? '' : `<p class="post__excerpt">${esc(post.excerpt)}</p>
            <span class="post__more" aria-hidden="true">Διαβάστε το άρθρο${icon('arrow')}</span>`}
          </div>
        </article>`;
}

/* ---------- Pages ---------- */

function page(parts, { root, path, title, description, type, schema, main }) {
  return `<!doctype html>
<html lang="el">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${SITE}${path}">
  <meta name="theme-color" content="#ffffff">
  <meta name="format-detection" content="telephone=no">
  <meta property="og:type" content="${type}">
  <meta property="og:locale" content="el_GR">
  <meta property="og:site_name" content="${BRAND}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${SITE}${path}">
  <meta name="twitter:card" content="summary">
  <link rel="icon" href="${root}assets/img/favicon.svg" type="image/svg+xml">
  <script>document.documentElement.classList.add('js');</script>
  ${parts.fonts}
  <link rel="stylesheet" href="${root}assets/css/styles.css">
  <script src="${root}assets/js/main.js" defer></script>
  <script type="application/ld+json">${jsonLd(schema)}</script>
</head>
<body>
  <a class="skip-link" href="#main">Μετάβαση στο περιεχόμενο</a>
  ${parts.sprite}
  ${parts.header(root)}
  <main id="main" tabindex="-1">
${main}
  </main>
  ${parts.footer(root)}
</body>
</html>
`;
}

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
  return page(parts, {
    root,
    path: 'blog/',
    title: `Άρθρα | ${BRAND}`,
    description,
    type: 'website',
    schema: { '@context': 'https://schema.org', '@type': 'Blog', name: `Άρθρα | ${BRAND}`, url: `${SITE}blog/`, inLanguage: 'el', description, publisher: { '@type': 'Organization', name: COMPANY, url: SITE } },
    main: `    <section class="blog-head" aria-labelledby="blog-title">
      <div class="hero__backdrop" aria-hidden="true"><div class="hero__grid"></div></div>
      <div class="container">
        <p class="eyebrow">Άρθρα</p>
        <h1 class="blog-head__title" id="blog-title">Λογιστικά &amp; φορολογικά, με <span class="root-word root-word--ink">απλά λόγια<svg class="root-word__tick" viewBox="0 0 44 100" aria-hidden="true" focusable="false"><path d="M4 55 15 86 37 9" pathLength="1"/></svg><span class="root-word__bar" aria-hidden="true"></span></span></h1>
        <p class="blog-head__lead">Οδηγοί και σκέψεις για όσα απασχολούν μια επιχείρηση: από την έναρξη και τα βιβλία έως τους φορολογικούς ελέγχους.</p>
        ${filters}
      </div>
    </section>
    <section class="blog-list" aria-label="Όλα τα άρθρα">
      <div class="container">
        <div class="posts">
        ${cards || empty}
        </div>
      </div>
    </section>`
  });
}

function articlePage(post, posts, parts) {
  const root = '../../';
  const others = posts.filter(other => other !== post);
  const related = [...others.filter(other => other.category === post.category), ...others.filter(other => other.category !== post.category)].slice(0, RELATED_COUNT);
  const hasToc = post.toc.length > 1;
  const toc = !hasToc ? '' : `<aside class="toc" aria-labelledby="toc-title">
          <p class="toc__title" id="toc-title">Σε αυτό το άρθρο</p>
          <ol>${post.toc.map(item => `<li><a href="#${item.id}">${item.text}</a></li>`).join('')}</ol>
        </aside>`;
  const relatedSection = !related.length ? '' : `
    <section class="related" aria-labelledby="related-title">
      <div class="container">
        <div class="latest__head">
          <h2 id="related-title">Διαβάστε επίσης</h2>
          <a class="link-arrow" href="../"><span>Όλα τα άρθρα</span>${icon('arrow')}</a>
        </div>
        <div class="posts">
        ${related.map(other => postCard(other, parts, root)).join('\n        ')}
        </div>
      </div>
    </section>`;
  return page(parts, {
    root,
    path: `blog/${post.slug}/`,
    title: `${post.title} | ${BRAND}`,
    description: post.excerpt,
    type: 'article',
    schema: {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: post.title,
      description: post.excerpt,
      datePublished: post.date,
      dateModified: post.updated || post.date,
      inLanguage: 'el',
      url: `${SITE}blog/${post.slug}/`,
      mainEntityOfPage: `${SITE}blog/${post.slug}/`,
      author: { '@type': 'Organization', name: COMPANY, url: SITE },
      publisher: { '@type': 'Organization', name: COMPANY, logo: { '@type': 'ImageObject', url: `${SITE}assets/img/logo.png` } }
    },
    main: `    <div class="read-progress" aria-hidden="true"></div>
    <article class="article">
      <header class="article__head">
        <div class="hero__backdrop" aria-hidden="true"><div class="hero__grid"></div></div>
        <div class="container">
          <nav class="crumbs" aria-label="Διαδρομή">
            <ol><li><a href="${root}">Αρχική</a></li><li><a href="../">Άρθρα</a></li></ol>
          </nav>
          <div class="article__intro">
            <p class="post__meta"><span class="post__cat">${esc(post.category)}</span><time datetime="${post.date}">${greekDate(post.date)}</time><span>${readTime(post.minutes)}</span></p>
            <h1 class="article__title">${esc(post.title)}</h1>
            <p class="article__lead">${esc(post.excerpt)}</p>
          </div>
          ${cover(post, parts, root, 'article__cover')}
        </div>
      </header>
      <div class="container article__layout${hasToc ? '' : ' article__layout--solo'}">
        ${toc}
        <div class="article__body">
          <div class="prose">
${post.html}
          </div>
          <p class="article__note">${icon('alert')}<span>Το άρθρο έχει ενημερωτικό χαρακτήρα και δεν αποτελεί εξατομικευμένη λογιστική ή φορολογική συμβουλή.</span></p>
        </div>
      </div>
    </article>
    <section class="article-cta" aria-labelledby="cta-title">
      <div class="container">
        <div class="article-cta__panel on-dark">
          <svg class="contact__root" viewBox="0 0 520 200" aria-hidden="true" focusable="false"><path d="M10 120 44 104l52 86 74-178h340"/></svg>
          <div>
            <h2 id="cta-title">Έχετε ερωτήσεις για το θέμα;</h2>
            <p>Πείτε μας για την επιχείρησή σας και θα το δούμε μαζί.</p>
          </div>
          <div class="article-cta__actions">
            <a class="btn btn--light" href="${root}#epikoinonia"><span class="btn__icon" aria-hidden="true">${icon('arrow')}</span>Επικοινωνήστε μαζί μας</a>
            <a class="article-cta__phone" href="tel:+302104810111">${icon('phone')}210 481 0111</a>
          </div>
        </div>
      </div>
    </section>${relatedSection}`
  });
}

function homeSection(posts, parts) {
  if (!posts.length) return '<!-- blog:latest --><!-- /blog:latest -->';
  const [lead, ...rest] = posts.slice(0, HOME_COUNT);
  return `<!-- blog:latest (generated by tools/build-blog.mjs from content/blog: do not edit here) -->
    <section class="latest" id="arthra" aria-labelledby="latest-title">
      <div class="container">
        <header class="latest__head" data-reveal>
          <div>
            <p class="eyebrow">Άρθρα</p>
            <h2 id="latest-title">Χρήσιμες γνώσεις για την επιχείρησή σας</h2>
            <p class="latest__lead">Λογιστικά και φορολογικά θέματα, εξηγημένα με απλά λόγια.</p>
          </div>
          <a class="link-arrow" href="blog/"><span>Όλα τα άρθρα</span>${icon('arrow')}</a>
        </header>
        <div class="latest__grid">
        ${postCard(lead, parts, '', { variant: 'lead' })}
        <div class="latest__side">
        ${rest.map(post => postCard(post, parts, '', { variant: 'row' })).join('\n        ')}
        </div>
        </div>
      </div>
    </section>
    <!-- /blog:latest -->`;
}

function sitemap(posts) {
  const newest = posts.reduce((latest, post) => (post.date > latest ? post.date : latest), '2026-10-29');
  const entry = (path, date) => `  <url>\n    <loc>${SITE}${path}</loc>\n    <lastmod>${date}</lastmod>\n  </url>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[entry('', newest), entry('blog/', newest), ...posts.map(post => entry(`blog/${post.slug}/`, post.updated || post.date))].join('\n')}
</urlset>
`;
}

export function buildBlog(base = resolve(dirname(fileURLToPath(import.meta.url)), '..')) {
  const outDir = join(base, 'blog'), homePath = join(base, 'index.html');
  const home = readFileSync(homePath, 'utf8');
  const parts = sharedParts(home);
  const posts = readPosts(base).filter(post => !post.draft);
  for (const post of posts) {
    Object.assign(post, renderMarkdown(post.source, '../../'));
    post.minutes = Math.max(1, Math.round(post.source.split(/\s+/).filter(Boolean).length / 200));
  }
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'index.html'), indexPage(posts, parts));
  for (const post of posts) {
    mkdirSync(join(outDir, post.slug), { recursive: true });
    writeFileSync(join(outDir, post.slug, 'index.html'), articlePage(post, posts, parts));
  }
  writeFileSync(homePath, home.replace(/<!-- blog:latest[\s\S]*?<!-- \/blog:latest -->/, () => homeSection(posts, parts)));
  writeFileSync(join(base, 'sitemap.xml'), sitemap(posts));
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
