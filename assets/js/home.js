/* The main page: the hero's depth and chart, the "how we work" line, and the service
   links that preselect a subject in the contact form. */
(() => {
  const { root, $, $$, clamp, reduceMotion, trackScroll } = window.Site;

  /* Gentle depth for the hero composition (fine pointers only) */
  const hero = $('.hero');
  const art = $('.hero__art');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  let frame = 0;
  hero.addEventListener('pointermove', event => {
    if (frame || !finePointer.matches || reduceMotion.matches) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const rect = art.getBoundingClientRect();
      const x = (event.clientX - rect.left - rect.width / 2) / (rect.width / 2);
      const y = (event.clientY - rect.top - rect.height / 2) / (rect.height / 2);
      art.style.setProperty('--px', clamp(-x, -1, 1).toFixed(3));
      art.style.setProperty('--py', clamp(-y, -1, 1).toFixed(3));
    });
  });
  hero.addEventListener('pointerleave', () => {
    art.style.setProperty('--px', '0');
    art.style.setProperty('--py', '0');
  });

  /* The chart builds itself once the logo has landed */
  if (root.classList.contains('intro-pending')) {
    const chart = $('.piece--chart .art-svg');
    const building = chart.src.replace('chart.svg', 'hero-chart.svg');
    new Image().src = building;
    document.addEventListener('intro-docked', () => { chart.src = building; }, { once: true });
  }

  /* "How we work": the line fills as the steps scroll past */
  const steps = $('[data-steps]');
  const items = $$('.step', steps);
  const request = trackScroll(() => {
    if (reduceMotion.matches) {
      steps.style.setProperty('--progress', '1');
      items.forEach(item => item.classList.add('is-active'));
      return;
    }
    const line = innerHeight * .6;
    const rect = steps.getBoundingClientRect();
    const track = rect.height - 90; // matches the inset of .steps::after
    steps.style.setProperty('--progress', clamp((line - rect.top - 30) / track, 0, 1).toFixed(4));
    items.forEach(item => item.classList.toggle('is-active', item.getBoundingClientRect().top + 44 <= line));
  });
  reduceMotion.addEventListener('change', request);

  /* Service links preselect the matching subject in the contact form */
  const subject = $('#f-subject');
  $$('[data-service]').forEach(link => {
    link.addEventListener('click', () => {
      const option = [...subject.options].find(item => item.text === link.dataset.service);
      if (option) subject.value = option.value;
    });
  });
})();
