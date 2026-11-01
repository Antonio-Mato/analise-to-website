/* Article cards, wherever they appear: what has been read. */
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
})();
