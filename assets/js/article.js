/* The behaviour of every article. All article pages run this one class, so the reading
   tools, the progress bar and the contents work the same on each of them. */
(() => {
  const { root, $, $$, clamp, reduceMotion, trackScroll, readMemory, writeMemory, timeLeft } = window.Site;

  class ArticleReader {
    static sizes = [.9, 1, 1.12, 1.25, 1.4];
    static start = 120; // the text counts as started once it reaches the header

    constructor(article, tools) {
      this.slug = article.dataset.article;
      this.minutes = Number(article.dataset.minutes);
      this.tools = tools;
      this.prose = $('.prose', article);
      this.progress = $('.read-progress');
      this.panel = $('#reader-panel');
      this.open = $('.reader__open', tools);
      this.focus = $('.reader__focus', tools);
      this.left = $('.reader__left', tools);
      this.ring = $('.reader__ring-value', tools);
      this.resume = $('.reader__resume', tools);
      this.scale = readMemory().scale ?? 1;
      this.read = 0;
      this.distance = 0;
      this.savedAt = 0;

      this.bindTools();
      this.showSize();
      trackScroll(() => this.followScroll());
      requestAnimationFrame(() => { // both read the scroll position, so they wait for the first frame
        this.stepAsideWhileReading();
        this.offerToContinue();
      });
      addEventListener('pagehide', () => this.save());
      this.watchContents();
    }

    bindTools() {
      this.open.addEventListener('click', () => this.setPanel(this.panel.hidden));
      this.focus.addEventListener('click', () => this.setFocus(!root.hasAttribute('data-focus')));
      $$('[data-size]', this.tools).forEach(button => {
        button.addEventListener('click', () => {
          const { sizes } = ArticleReader;
          this.scale = sizes[sizes.indexOf(this.scale) + Number(button.dataset.size)];
          this.showSize();
        });
      });
      addEventListener('click', event => {
        if (!this.panel.hidden && !this.tools.contains(event.target)) this.setPanel(false);
      });
      addEventListener('keydown', event => {
        if (event.key !== 'Escape') return;
        if (!this.panel.hidden) {
          this.setPanel(false);
          this.open.focus();
        } else {
          this.setFocus(false);
        }
      });
    }

    setPanel(show) {
      this.panel.hidden = !show;
      this.open.setAttribute('aria-expanded', String(show));
    }

    setFocus(show) {
      root.toggleAttribute('data-focus', show);
      this.focus.setAttribute('aria-pressed', String(show));
    }

    showSize() {
      const { sizes } = ArticleReader;
      root.style.setProperty('--read-scale', this.scale);
      $('.reader__value', this.tools).textContent = `${Math.round(this.scale * 100)}%`;
      $$('[data-size]', this.tools).forEach(button => {
        button.disabled = sizes[sizes.indexOf(this.scale) + Number(button.dataset.size)] === undefined;
      });
      writeMemory({ scale: this.scale });
    }

    // The header and, on phones, the tools step aside while reading downwards.
    stepAsideWhileReading() {
      let lastY = scrollY;
      addEventListener('scroll', () => {
        const moved = scrollY - lastY;
        if (Math.abs(moved) < 8) return;
        root.classList.toggle('is-reading-on', moved > 0 && scrollY > 320 && this.panel.hidden);
        lastY = scrollY;
      }, { passive: true });
    }

    // Offers to continue, without moving the page by itself.
    offerToContinue() {
      const saved = readMemory().articles?.[this.slug];
      if (!saved || saved.done || saved.read <= .05 || location.hash || scrollY >= 100) return;
      this.resume.hidden = false;
      this.resume.textContent = `Συνέχεια από το ${Math.round(saved.read * 100)}%`;
      this.resume.addEventListener('click', () => {
        scrollTo({ top: saved.read * this.distance + this.prose.getBoundingClientRect().top + scrollY - ArticleReader.start, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
        this.resume.hidden = true;
      });
    }

    followScroll() {
      const rect = this.prose.getBoundingClientRect();
      this.distance = Math.max(1, rect.height - innerHeight + ArticleReader.start);
      this.read = clamp((ArticleReader.start - rect.top) / this.distance, 0, 1);
      this.progress.style.setProperty('--read', this.read.toFixed(4));
      this.ring.style.strokeDashoffset = 100 - this.read * 100;
      this.left.textContent = this.read > .97 ? 'Ολοκληρώθηκε'
        : this.read < .02 ? `${this.minutes} ${this.minutes === 1 ? 'λεπτό' : 'λεπτά'} ανάγνωσης`
        : timeLeft(this.minutes, this.read);
      if (this.read > .1) this.resume.hidden = true;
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

    // Marks the contents link of the section in view.
    watchContents() {
      const links = $$('.toc a');
      if (!links.length || !('IntersectionObserver' in window)) return;
      const spy = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          links.forEach(link => link.classList.toggle('is-active', link.hash === `#${entry.target.id}`));
        });
      }, { rootMargin: '-15% 0px -75% 0px' });
      links.forEach(link => spy.observe($(link.hash)));
    }
  }

  new ArticleReader($('[data-article]'), $('.reader'));
})();
