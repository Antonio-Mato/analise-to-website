// The format of every article. Each page in enimerosi/ comes from this one class, the one
// template in templates/article.html and the one stylesheet assets/css/article.css, so
// all articles look and work the same. To change the format, change those files.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { BRAND, COMPANY, FIRM_ID, HUB, SHARE_IMAGE, SITE, articleAddress, breadcrumbs, cover, esc, fill, greekDate, icon, page, postCard, readTime } from './site-parts.mjs';

const ROOT = '../'; // article pages sit one folder down from the site root
const RELATED_COUNT = 3;
const LONG_TITLE = 58; // characters; longer titles get a smaller size on the cover
const COVER_COLOR = '#0b4a50';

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

  get hasContents() {
    return this.post.toc.length > 1;
  }

  get contentsList() {
    return `<ol>${this.post.toc.map(item => `<li><a href="#${item.id}">${item.text}</a></li>`).join('')}</ol>`;
  }

  get contents() {
    if (!this.hasContents) return '';
    return `<aside class="toc" aria-labelledby="toc-title">
            <p class="toc__title" id="toc-title">Σε αυτό το άρθρο</p>
            ${this.contentsList}
          </aside>`;
  }

  get contentsFolded() {
    if (!this.hasContents) return '';
    return `<details class="toc-inline">
              <summary>Σε αυτό το άρθρο${icon('arrow')}</summary>
              ${this.contentsList}
            </details>`;
  }

  pagerLink(other, label, side) {
    if (!other) return '';
    return `<a class="read-next__link read-next__link--${side}" href="${other.slug}.html">
                <span class="read-next__label">${icon('arrow')}${label}</span>
                <span class="read-next__title">${esc(other.title)}</span>
              </a>`;
  }

  get pager() {
    if (!this.others.length) return '';
    const position = this.posts.indexOf(this.post);
    return `<nav class="read-next" aria-label="Άλλες δημοσιεύσεις">
              ${this.pagerLink(this.posts[position - 1], 'Προηγούμενο', 'prev')}
              ${this.pagerLink(this.posts[position + 1], 'Επόμενο', 'next')}
            </nav>`;
  }

  get relatedSection() {
    if (!this.related.length) return '';
    return `
    <section class="related" aria-labelledby="related-title">
      <div class="container">
        <div class="latest__head">
          <h2 id="related-title">Διαβάστε επίσης</h2>
          <a class="link-arrow" href="index.html"><span>Όλη η ενημέρωση</span>${icon('arrow')}</a>
        </div>
        <div class="posts">
        ${this.related.map(other => postCard(other, this.parts, ROOT)).join('\n        ')}
        </div>
      </div>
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
      minutes: post.minutes,
      readTime: readTime(post.minutes),
      focusIcon: icon('focus'),
      alertIcon: icon('alert'),
      arrowIcon: icon('arrow'),
      phoneIcon: icon('phone'),
      photoClass: post.cover ? ' article__head--photo' : '',
      cover: cover(post, ROOT, { extra: 'article__cover', tone: 'deep' }),
      category: esc(post.category),
      date: post.date,
      dateText: greekDate(post.date),
      longTitle: post.title.length > LONG_TITLE ? ' article__title--long' : '',
      title: esc(post.title),
      excerpt: esc(post.excerpt),
      contents: this.contents,
      contentsFolded: this.contentsFolded,
      sections: this.hasContents ? ' prose--sections' : '',
      text: post.html,
      pager: this.pager,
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
      themeColor: COVER_COLOR,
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
