/* Runs before first paint on the blog and article pages: tells the styles that
   JavaScript is available, and restores the reader's text size. */
document.documentElement.classList.add('js');
try {
  const { scale } = JSON.parse(localStorage.getItem('analyse-to-reading')) || {};
  if (scale) document.documentElement.style.setProperty('--read-scale', scale);
} catch { /* a blocked or empty store just means the default size */ }
