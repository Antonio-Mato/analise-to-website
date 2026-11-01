/* ΑΜ Ανάλυσέ το — what every page shares: small helpers, the header and menu, and the
   reveals on scroll. Loaded first; the page's own scripts use window.Site.
   Progressive enhancement only: every section reads and works without JavaScript. */
window.Site = (() => {
  const root = document.documentElement;
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const icon = name => `<svg class="ico" aria-hidden="true"><use href="#i-${name}"/></svg>`;

  /* Runs update at most once per frame on scroll and resize, starting with the first frame.
     Nothing here reads a position any sooner: that would force the page's first layout
     in the middle of the scripts and keep the phone busy for longer in one go. */
  const trackScroll = update => {
    let queued = false;
    const request = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        update();
      });
    };
    addEventListener('scroll', request, { passive: true });
    addEventListener('resize', request);
    request();
    return request;
  };

  /* Reading memory: text size and progress stay in this browser only */
  const memoryKey = 'analyse-to-reading';
  const readMemory = () => {
    try {
      return JSON.parse(localStorage.getItem(memoryKey)) || {};
    } catch {
      return {};
    }
  };
  const writeMemory = change => {
    try {
      localStorage.setItem(memoryKey, JSON.stringify({ ...readMemory(), ...change }));
    } catch { /* a private window keeps nothing, and the page still works */ }
  };
  const timeLeft = (minutes, read) => {
    const left = Math.max(1, Math.ceil(minutes * (1 - read)));
    return `${left} ${left === 1 ? 'λεπτό' : 'λεπτά'} ακόμη`;
  };

  /* Header: elevated once the page scrolls */
  const header = $('#site-header');
  const onScroll = () => header.classList.toggle('is-scrolled', scrollY > 8);
  addEventListener('scroll', onScroll, { passive: true });
  requestAnimationFrame(onScroll);

  /* Mobile menu (disclosure) */
  const toggle = $('.menu-toggle');
  const nav = $('#site-nav');
  const desktop = matchMedia('(min-width: 1024px)');
  const setMenu = open => {
    header.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
  };
  toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
  nav.addEventListener('click', event => { if (event.target.closest('a')) setMenu(false); });
  nav.addEventListener('focusout', event => {
    if (!desktop.matches && !header.contains(event.relatedTarget)) setMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && header.classList.contains('is-open')) {
      setMenu(false);
      toggle.focus();
    }
  });
  document.addEventListener('click', event => {
    if (header.classList.contains('is-open') && !header.contains(event.target)) setMenu(false);
  });
  desktop.addEventListener('change', () => setMenu(false));

  /* Highlight the navigation link of the section in view */
  const links = new Map($$('.nav__link[href^="#"]').map(link => [link.hash.slice(1), link]));
  if ('IntersectionObserver' in window) {
    const spy = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        const link = links.get(entry.target.id);
        if (!link) return;
        if (entry.isIntersecting) {
          links.forEach(other => { other.classList.remove('is-active'); other.removeAttribute('aria-current'); });
          link.classList.add('is-active');
          link.setAttribute('aria-current', 'true');
        } else {
          link.classList.remove('is-active');
          link.removeAttribute('aria-current');
        }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    links.forEach((link, id) => {
      const section = document.getElementById(id);
      if (section) spy.observe(section);
    });
  }

  /* Phones: the call bar appears once the first screen has gone by, and steps aside at
     the contact form, where it would only cover what someone is typing. */
  const callBar = $('.call-bar');
  const contact = $('#epikoinonia');
  let contactInView = false;
  const placeCallBar = () => callBar.classList.toggle('is-shown', scrollY > innerHeight * .7 && !contactInView);
  addEventListener('scroll', placeCallBar, { passive: true });
  if (contact && 'IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      contactInView = entry.isIntersecting;
      placeCallBar();
    }).observe(contact);
  }

  /* Reveal sections and draw the phone arrows as they enter */
  $$('[data-stagger]').forEach(group => {
    [...group.children].forEach((child, index) => child.style.setProperty('--d', `${index * 110}ms`));
  });
  if ('IntersectionObserver' in window && !reduceMotion.matches) {
    const targets = [...$$('[data-reveal]'), ...$$('.flow__link'), ...$$('.prose > :is(h2, blockquote)')];
    const observer = new IntersectionObserver((entries, self) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        self.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: .15 });
    targets.forEach(element => observer.observe(element));
    root.classList.add('reveal-ready');
  }

  $$('[data-year]').forEach(element => { element.textContent = String(new Date().getFullYear()); });

  return { root, $, $$, clamp, reduceMotion, icon, trackScroll, readMemory, writeMemory, timeLeft };
})();
