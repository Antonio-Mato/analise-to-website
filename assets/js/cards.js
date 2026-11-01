/* Article cards, wherever they appear: how far an unfinished article has been read. */
(() => {
  const { $, $$, readMemory } = window.Site;

  const remembered = readMemory().articles || {};
  $$('.post[data-slug]').forEach(post => {
    const state = remembered[post.dataset.slug];
    if (state && !state.done) {
      const bar = document.createElement('span');
      bar.className = 'post__read';
      bar.style.setProperty('--read', Number(state.read) || 0);
      ($('.cover', post) || post).append(bar);
    }
  });
})();
