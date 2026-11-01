/* The Ενημέρωση page: search, category filters and the row of unfinished articles. */
(() => {
  const { $, $$, readMemory, timeLeft } = window.Site;

  /* Search and filter by category, ignoring accents and final sigma */
  const filters = $$('.filter');
  const posts = $$('.posts > .post');
  const search = $('#article-search');
  const count = $('.blog-list__count');
  const none = $('.posts__none');
  const plain = text => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/ς/g, 'σ');
  let category = '';
  const showPosts = () => {
    const words = plain(search?.value || '').split(/\s+/).filter(Boolean);
    let shown = 0;
    posts.forEach(post => {
      const text = plain(post.textContent);
      post.hidden = Boolean(category && post.dataset.category !== category) || !words.every(word => text.includes(word));
      if (!post.hidden) shown++;
    });
    if (count) count.textContent = `${shown} ${shown === 1 ? 'δημοσίευση' : 'δημοσιεύσεις'}`;
    if (none) none.hidden = shown > 0;
  };
  filters.forEach(button => {
    button.addEventListener('click', () => {
      category = button.dataset.filter;
      filters.forEach(other => other.setAttribute('aria-pressed', String(other === button)));
      showPosts();
    });
  });
  search?.addEventListener('input', showPosts);
  if (count) showPosts();

  /* What to continue reading */
  const resumeList = $('#resume .resume__list');
  if (resumeList) {
    const unfinished = Object.entries(readMemory().articles || {})
      .filter(([, state]) => !state.done)
      .sort(([, a], [, b]) => b.time - a.time)
      .map(([slug, state]) => ({ post: posts.find(post => post.dataset.slug === slug), state }))
      .filter(({ post }) => post)
      .slice(0, 3);
    unfinished.forEach(({ post, state }) => {
      const link = document.createElement('a');
      link.className = 'resume__item';
      link.href = $('.post__title a', post).href;
      link.style.setProperty('--read', state.read);
      link.innerHTML = '<span class="resume__name"></span><span class="resume__meta"></span><span class="resume__bar" aria-hidden="true"></span>';
      $('.resume__name', link).textContent = $('.post__title', post).textContent;
      $('.resume__meta', link).textContent = `${Math.round(state.read * 100)}% · ${timeLeft(Number(post.dataset.minutes), state.read)}`;
      resumeList.append(link);
    });
    $('#resume').hidden = !unfinished.length;
  }
})();
