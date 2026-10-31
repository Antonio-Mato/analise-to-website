// Static blog generator, no dependencies. Turns the articles in database/articles.db
// into the blog pages, the homepage's "latest articles" section and sitemap.xml.
// Usage: node tools/build-blog.mjs   (tools/articles.mjs runs it after every change)
// The header, footer, icons, fonts and cover art are read from index.html, so
// edits there reach the blog on the next build.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readArticles } from './articles.mjs';

const SITE = 'https://analiseto.gr/';
const BRAND = 'ΑΜ Ανάλυσέ το';
const COMPANY = 'ΑΜ Ανάλυσέ το ΙΚΕ';
const HOME_COUNT = 4;
const RELATED_COUNT = 3;
const LONG_TITLE = 58; // characters; longer titles get a smaller size on the article's cover
const READING_FONT = 'family=Literata:ital,opsz,wght@0,7..72,400..700;1,7..72,400..700';

// Cover scenes: [hero illustration piece, x%, y%, width%, rotation in degrees].
const SCENES = {
  report: [['chart', 15, 19, 56, -2], ['check', 66, 58, 13, 0], ['pct', 8, 11, 12, -10]],
  tax: [['receipt', 29, 13, 26, -6], ['pct', 57, 16, 16, 8], ['coins', 52, 52, 30, 0]],
  books: [['calc', 27, 16, 26, -8], ['coins', 49, 44, 33, 0], ['check', 62, 17, 12, 0]],
  start: [['receipt', 44, 11, 25, 7], ['chart', 11, 34, 44, -3], ['check', 62, 60, 14, 0]]
};
const TONES = ['deep', 'brand', 'soft', 'sand'];
const TONE_COLORS = { deep: '#0b4a50', brand: '#00666d', soft: '#eef8f8', sand: '#fbecc9', photo: '#073337' };
const DARK_TONES = ['deep', 'brand', 'photo'];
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

// The Markdown subset articles need: headings, paragraphs, bold, italic, links,
// lists, quotes, images and dividers. "/" links are made relative to the site root.
// A backslash keeps a character literal: \* in text, or at the start of a line
// that would otherwise begin a list, heading or quote.
function renderMarkdown(source, root) {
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

// A category's cover colour and scene; a new category gets a steady pick of both.
function coverLook(post) {
  const names = Object.keys(SCENES);
  const hash = [...(post.category || '')].reduce((sum, ch) => sum * 31 + ch.codePointAt(0) >>> 0, 7);
  return CATEGORY_COVERS[post.category] || [TONES[hash % TONES.length], names[hash % names.length]];
}

function cover(post, parts, root, extra = '') {
  const classes = `post__cover cover ${extra}`.trim();
  if (post.cover) {
    return `<div class="${classes}"><img class="cover__img" src="${root}${esc(post.cover.replace(/^\//, ''))}" alt=""${extra ? '' : ' loading="lazy"'} decoding="async"></div>`;
  }
  const [tone, scene] = coverLook(post);
  const pieces = SCENES[scene].map(([name, x, y, width, rotate]) =>
    `<div class="cover__piece" style="--x:${x}%;--y:${y}%;--w:${width}%;--r:${rotate}deg">${parts.art(name)}</div>`).join('');
  return `<div class="${classes} cover--${tone}" aria-hidden="true"><svg class="cover__root" viewBox="0 0 520 200" focusable="false"><path d="M10 120 44 104l52 86 74-178h340"/></svg><div class="cover__art">${pieces}</div></div>`;
}

function postCard(post, parts, root, { variant = '', heading = 'h3' } = {}) {
  const compact = variant === 'row';
  return `<article class="post${variant ? ` post--${variant}` : ''}" data-slug="${post.slug}" data-minutes="${post.minutes}" data-category="${esc(post.category)}" data-reveal>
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

function page(parts, { root, path, title, description, type, schema, main, fonts = parts.fonts, themeColor = '#ffffff' }) {
  return `<!doctype html>
<html lang="el">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${SITE}${path}">
  <meta name="theme-color" content="${themeColor}">
  <meta name="format-detection" content="telephone=no">
  <meta property="og:type" content="${type}">
  <meta property="og:locale" content="el_GR">
  <meta property="og:site_name" content="${BRAND}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${SITE}${path}">
  <meta name="twitter:card" content="summary">
  <link rel="icon" href="${root}assets/img/favicon.svg" type="image/svg+xml">
  <script>
    // Applies the reader's saved theme and text size before the first paint.
    document.documentElement.classList.add('js');
    try {
      const reading = JSON.parse(localStorage.getItem('analyse-to-reading')) || {};
      if (reading.theme) document.documentElement.dataset.theme = reading.theme;
      if (reading.scale) document.documentElement.style.setProperty('--read-scale', reading.scale);
    } catch { /* a blocked or empty store just means the default look */ }
  </script>
  ${fonts}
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
    schema: { '@context': 'https://schema.org', '@type': 'Blog', name: `Άρθρα | ${BRAND}`, url: `${SITE}blog/`, inLanguage: 'el', description, publisher: { '@type': 'Organization', name: COMPANY, url: SITE } },
    main: `    <section class="blog-head" aria-labelledby="blog-title">
      <div class="hero__backdrop" aria-hidden="true"><div class="hero__grid"></div></div>
      <div class="container">
        <p class="eyebrow">Αναγνωστήριο</p>
        <h1 class="blog-head__title" id="blog-title">Λογιστικά &amp; φορολογικά, με <span class="root-word root-word--ink">απλά λόγια<svg class="root-word__tick" viewBox="0 0 44 100" aria-hidden="true" focusable="false"><path d="M4 55 15 86 37 9" pathLength="1"/></svg><span class="root-word__bar" aria-hidden="true"></span></span></h1>
        <p class="blog-head__lead">Οδηγοί και σκέψεις για όσα απασχολούν μια επιχείρηση: από την έναρξη και τα βιβλία έως τους φορολογικούς ελέγχους.</p>
        ${search}
        ${filters}
      </div>
    </section>
    <section class="blog-list" aria-label="Όλα τα άρθρα">
      <div class="container">
        <section class="resume" id="resume" aria-labelledby="resume-title" hidden>
          <h2 class="resume__title" id="resume-title">Συνεχίστε την ανάγνωση</h2>
          <div class="resume__list"></div>
        </section>
        <p class="blog-list__count" role="status"></p>
        <div class="posts">
        ${cards || empty}
        </div>
        <p class="posts__none" hidden>Δεν βρέθηκαν άρθρα. Δοκιμάστε άλλη λέξη ή κατηγορία.</p>
      </div>
    </section>`
  });
}

function articlePage(post, posts, parts) {
  const root = '../../';
  const others = posts.filter(other => other !== post);
  const related = [...others.filter(other => other.category === post.category), ...others.filter(other => other.category !== post.category)].slice(0, RELATED_COUNT);
  const position = posts.indexOf(post);
  const pageLink = (other, label, side) => !other ? '' : `<a class="read-next__link read-next__link--${side}" href="../${other.slug}/">
            <span class="read-next__label">${icon('arrow')}${label}</span>
            <span class="read-next__title">${esc(other.title)}</span>
          </a>`;
  const pager = others.length ? `<nav class="read-next" aria-label="Άλλα άρθρα">
          ${pageLink(posts[position - 1], 'Προηγούμενο', 'prev')}
          ${pageLink(posts[position + 1], 'Επόμενο', 'next')}
        </nav>` : '';
  const hasToc = post.toc.length > 1;
  const tocLinks = `<ol>${post.toc.map(item => `<li><a href="#${item.id}">${item.text}</a></li>`).join('')}</ol>`;
  const toc = !hasToc ? '' : `<aside class="toc" aria-labelledby="toc-title">
          <p class="toc__title" id="toc-title">Σε αυτό το άρθρο</p>
          ${tocLinks}
        </aside>`;
  const tocInline = !hasToc ? '' : `<details class="toc-inline">
            <summary>Σε αυτό το άρθρο${icon('arrow')}</summary>
            ${tocLinks}
          </details>`;
  const tone = post.cover ? 'photo' : coverLook(post)[0];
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
    fonts: parts.fonts.replace('&amp;display=', `&amp;${READING_FONT}&amp;display=`),
    themeColor: TONE_COLORS[tone],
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
    ${readerTools(post)}
    <article class="article" data-article="${post.slug}" data-minutes="${post.minutes}">
      <header class="article__head article__head--${tone}${DARK_TONES.includes(tone) ? ' on-dark' : ''}">
        ${cover(post, parts, root, 'article__cover')}
        <div class="container article__intro">
          <nav class="crumbs" aria-label="Διαδρομή">
            <ol><li><a href="${root}">Αρχική</a></li><li><a href="../">Άρθρα</a></li></ol>
          </nav>
          <div class="article__titles">
            <p class="post__meta"><span class="post__cat">${esc(post.category)}</span><time datetime="${post.date}">${greekDate(post.date)}</time><span>${readTime(post.minutes)}</span></p>
            <div class="article__root">
              <svg class="article__tick" viewBox="0 0 40 100" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M2 60 13 100 37 0" vector-effect="non-scaling-stroke"/></svg>
              <span class="article__bar" aria-hidden="true"></span>
              <h1 class="article__title${post.title.length > LONG_TITLE ? ' article__title--long' : ''}">${esc(post.title)}</h1>
            </div>
            <p class="article__lead">${esc(post.excerpt)}</p>
          </div>
        </div>
      </header>
      <div class="article__sheet">
        <div class="container article__layout">
          ${toc}
          <div class="article__body">
            ${tocInline}
            <div class="prose${hasToc ? ' prose--sections' : ''}">
${post.html}
            </div>
            <p class="article__note">${icon('alert')}<span>Το άρθρο έχει ενημερωτικό χαρακτήρα και δεν αποτελεί εξατομικευμένη λογιστική ή φορολογική συμβουλή.</span></p>
            ${pager}
          </div>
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

// First in the page, so keyboard users reach the tools without passing the whole article.
function readerTools(post) {
  return `<div class="reader" role="group" aria-label="Εργαλεία ανάγνωσης">
      <div class="reader__bar">
        <svg class="reader__ring" viewBox="0 0 36 36" aria-hidden="true" focusable="false"><circle cx="18" cy="18" r="15"/><circle class="reader__ring-value" cx="18" cy="18" r="15" pathLength="100"/></svg>
        <span class="reader__left">${readTime(post.minutes)}</span>
        <button class="reader__open" type="button" aria-expanded="false" aria-controls="reader-panel" aria-label="Ρυθμίσεις ανάγνωσης">Αα</button>
      </div>
      <button class="reader__resume" type="button" hidden></button>
      <div class="reader__panel" id="reader-panel" hidden>
        <p class="reader__label" id="reader-size">Μέγεθος κειμένου</p>
        <div class="reader__sizes" role="group" aria-labelledby="reader-size">
          <button class="reader__size" type="button" data-size="-1" aria-label="Μικρότερο κείμενο">Α</button>
          <span class="reader__value"></span>
          <button class="reader__size reader__size--up" type="button" data-size="1" aria-label="Μεγαλύτερο κείμενο">Α</button>
        </div>
        <p class="reader__label" id="reader-theme">Θέμα</p>
        <div class="reader__themes" role="group" aria-labelledby="reader-theme">
          <button class="reader__theme" type="button" data-choice="" aria-pressed="true"><span>Αα</span>Φωτεινό</button>
          <button class="reader__theme reader__theme--sepia" type="button" data-choice="sepia" aria-pressed="false"><span>Αα</span>Σέπια</button>
          <button class="reader__theme reader__theme--night" type="button" data-choice="night" aria-pressed="false"><span>Αα</span>Νυχτερινό</button>
        </div>
        <button class="reader__focus" type="button" aria-pressed="false">${icon('focus')}Εστίαση στο κείμενο</button>
      </div>
    </div>`;
}

function homeSection(posts, parts) {
  if (!posts.length) return '<!-- blog:latest --><!-- /blog:latest -->';
  const [lead, ...rest] = posts.slice(0, HOME_COUNT);
  return `<!-- blog:latest (generated by tools/build-blog.mjs from the article database: do not edit here) -->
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
  const posts = readArticles(base);
  for (const post of posts) {
    Object.assign(post, renderMarkdown(post.body, '../../'));
    post.minutes = Math.max(1, Math.round(post.body.split(/\s+/).filter(Boolean).length / 200));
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
