/* The behaviour of every article. All article pages run this one class. Nothing on the
   page changes: it only remembers how far each article has been read, for the cards and
   the Ενημέρωση page. */
(() => {
  const { $, clamp, trackScroll, readMemory, writeMemory } = window.Site;

  class ArticleReader {
    static start = 120; // the text counts as started once it reaches the header

    constructor(article) {
      this.slug = article.dataset.article;
      this.prose = $('.prose', article);
      this.read = 0;
      this.savedAt = 0;

      trackScroll(() => this.followScroll());
      addEventListener('pagehide', () => this.save());
    }

    followScroll() {
      const rect = this.prose.getBoundingClientRect();
      const distance = Math.max(1, rect.height - innerHeight + ArticleReader.start);
      this.read = clamp((ArticleReader.start - rect.top) / distance, 0, 1);
      if (Date.now() - this.savedAt > 800) {
        this.savedAt = Date.now();
        this.save();
      }
    }

    save() {
      if (this.read < .03) return;
      const articles = readMemory().articles || {};
      const done = articles[this.slug]?.done || this.read > .97;
      writeMemory({ articles: { ...articles, [this.slug]: { read: Number(this.read.toFixed(3)), done, time: Date.now() } } });
    }
  }

  const article = $('[data-article]'); // the privacy page uses this layout but is no article
  if (article) new ArticleReader(article);
})();
