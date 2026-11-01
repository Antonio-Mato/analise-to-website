/* The Ενημέρωση page: the row of unfinished articles. */
(() => {
  const { $, $$, readMemory, timeLeft } = window.Site;

  const posts = $$('.posts > .post');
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
