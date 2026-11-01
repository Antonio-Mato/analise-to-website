// The format of every article. Each page in enimerosi/ comes from this one class, the one
// template in templates/article.html and the one stylesheet assets/css/article.css, so
// all articles look and work the same. To change the format, change those files.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { BRAND, COMPANY, FIRM_ID, HUB, SHARE_IMAGE, SITE, articleAddress, breadcrumbs, esc, fill, greekDate, icon, page } from './site-parts.mjs';

const ROOT = '../'; // article pages sit one folder down from the site root
const RELATED_COUNT = 3;
const BAND_COLOR = '#0b4a50';

export class ArticlePage {
  constructor(post, posts, parts) {
    this.post = post;
    this.posts = posts;
    this.parts = parts;
  }

  get others() {
    return this.posts.filter(other => other !== this.post);
  }

  // Same category first, then the rest.
  get related() {
    const sameCategory = other => other.category === this.post.category;
    return [...this.others.filter(sameCategory), ...this.others.filter(other => !sameCategory(other))].slice(0, RELATED_COUNT);
  }

  get relatedSection() {
    if (!this.related.length) return '';
    return `
    <section class="article__column related" aria-labelledby="related-title">
      <h2 id="related-title">Διαβάστε επίσης</h2>
      <ul class="related__list">
        ${this.related.map(other => `<li><a href="${other.slug}.html">${esc(other.title)}</a></li>`).join('\n        ')}
      </ul>
      <a class="link-arrow" href="index.html"><span>Όλη η ενημέρωση</span>${icon('arrow')}</a>
    </section>`;
  }

  get schema() {
    const { post } = this;
    const url = SITE + articleAddress(post);
    const firm = { '@type': 'Organization', '@id': FIRM_ID, name: COMPANY, url: SITE, logo: { '@type': 'ImageObject', url: `${SITE}assets/img/logo.png` } };
    return {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Article',
          headline: post.title,
          description: post.excerpt,
          image: SHARE_IMAGE,
          datePublished: post.date,
          dateModified: post.updated || post.date,
          articleSection: post.category,
          inLanguage: 'el',
          url,
          mainEntityOfPage: url,
          author: firm,
          publisher: firm
        },
        breadcrumbs(['Αρχική', SITE], ['Ενημέρωση', `${SITE}${HUB}/`], [post.title, url])
      ]
    };
  }

  get main() {
    const { post, parts } = this;
    return fill(parts.templates.article, {
      root: ROOT,
      slug: post.slug,
      arrowIcon: icon('arrow'),
      phoneIcon: icon('phone'),
      category: esc(post.category),
      date: post.date,
      dateText: greekDate(post.date),
      title: esc(post.title),
      excerpt: esc(post.excerpt),
      photo: post.cover ? `<img class="article__photo" src="${ROOT}${esc(post.cover.replace(/^\//, ''))}" alt="" decoding="async">` : '',
      text: post.html,
      related: this.relatedSection
    });
  }

  get html() {
    const { post, parts } = this;
    return page(parts, {
      root: ROOT,
      path: articleAddress(post),
      title: `${post.title} | ${BRAND}`,
      description: post.excerpt,
      type: 'article',
      pageFiles: 'article',
      themeColor: BAND_COLOR,
      schema: this.schema,
      main: this.main
    });
  }

  write(base) {
    const file = join(base, articleAddress(this.post));
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, this.html);
  }
}
