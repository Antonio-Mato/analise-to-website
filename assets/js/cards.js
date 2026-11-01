/* Article cards, wherever they appear: what has been read, and the cover that grows into
   the article when a card is opened. */
(() => {
  const { $, $$, icon, readMemory } = window.Site;

  const remembered = readMemory().articles || {};
  $$('.post[data-slug]').forEach(post => {
    const state = remembered[post.dataset.slug];
    if (state?.done) {
      $('.post__meta', post).insertAdjacentHTML('beforeend', `<span class="post__done">${icon('check')}Διαβάστηκε</span>`);
    } else if (state) {
      const bar = document.createElement('span');
      bar.className = 'post__read';
      bar.style.setProperty('--read', Number(state.read) || 0);
      ($('.cover', post) || post).append(bar);
    }
  });

  /* The clicked cover grows into the article's cover (see article.css) */
  let openingCover = null;
  $$('.post__title a').forEach(link => {
    link.addEventListener('click', () => {
      if (openingCover) openingCover.style.viewTransitionName = '';
      const banner = $('.article__cover');
      if (banner) banner.style.viewTransitionName = 'none';
      openingCover = link.closest('.post').querySelector('.cover');
      if (openingCover) openingCover.style.viewTransitionName = 'article-cover';
    });
  });
  // A cover already hidden behind the sheet must not jump above it while leaving.
  addEventListener('pageswap', () => {
    if (scrollY < innerHeight * .4) return;
    $$('.article__cover, .article__intro, .article__sheet').forEach(part => {
      part.style.viewTransitionName = 'none';
    });
  });
})();
