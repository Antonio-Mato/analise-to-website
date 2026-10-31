/* ΑΜ Ανάλυσέ το — site interactions.
   Progressive enhancement only: every section reads and works without this
   file. The opening sequence is coordinated by the inline script in <head>. */
(() => {
  const root = document.documentElement;
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const icon = name => `<svg class="ico" aria-hidden="true"><use href="#i-${name}"/></svg>`;

  /* Header: elevated once the page scrolls */
  const header = $('#site-header');
  const onScroll = () => header.classList.toggle('is-scrolled', scrollY > 8);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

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

  /* Reveal sections and draw the service connectors as they enter */
  $$('[data-stagger]').forEach(group => {
    [...group.children].forEach((child, index) => child.style.setProperty('--d', `${index * 110}ms`));
  });
  if ('IntersectionObserver' in window && !reduceMotion.matches) {
    const targets = [...$$('[data-reveal]'), ...$$('.phase'), ...$$('.flow__link'), ...$$('.prose > :is(h2, blockquote)')];
    const show = element => element.classList.add(element.matches('.phase') ? 'is-drawn' : 'is-visible');
    const observer = new IntersectionObserver((entries, self) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        show(entry.target);
        self.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: .15 });
    targets.forEach(element => {
      const rect = element.getBoundingClientRect();
      if (rect.top < innerHeight * .9 && rect.bottom > 0) show(element);
      else observer.observe(element);
    });
    root.classList.add('reveal-ready');
  }

  /* Gentle depth for the hero composition (fine pointers only) */
  const hero = $('.hero');
  const art = $('.hero__art');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  if (hero && art) {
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
  }

  /* Runs update now, then at most once per frame on scroll and resize */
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
    update();
    return request;
  };

  /* "How we work": the line fills as the steps scroll past */
  const steps = $('[data-steps]');
  if (steps) {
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
  }

  /* Reading memory: theme, text size and progress stay in this browser only */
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

  /* Blog list: search and filter by category, ignoring accents and final sigma */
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
    if (count) count.textContent = `${shown} ${shown === 1 ? 'άρθρο' : 'άρθρα'}`;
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

  /* Blog list: what has been read, and what to continue */
  const remembered = readMemory().articles || {};
  $$('.post[data-slug]').forEach(post => {
    const state = remembered[post.dataset.slug];
    if (state?.done) {
      $('.post__meta', post).insertAdjacentHTML('beforeend', `<span class="post__done">${icon('check')}Διαβάστηκε</span>`);
    } else if (state) {
      $('.cover', post).insertAdjacentHTML('beforeend', `<span class="post__read" style="--read:${state.read}"></span>`);
    }
  });
  const resumeList = $('#resume .resume__list');
  if (resumeList) {
    const unfinished = Object.entries(remembered)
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

  /* Article: the reading tools */
  const reader = $('.reader');
  let followReading = () => {};
  if (reader) {
    const { article: slug, minutes } = $('[data-article]').dataset;
    const panel = $('#reader-panel');
    const open = $('.reader__open', reader);
    const focus = $('.reader__focus', reader);
    const left = $('.reader__left', reader);
    const ring = $('.reader__ring-value', reader);
    const resume = $('.reader__resume', reader);
    const scales = [.9, 1, 1.12, 1.25, 1.4];
    let { theme = '', scale = 1 } = readMemory();
    let lastRead = 0, savedAt = 0, scrollable = 0;

    const applySettings = () => {
      if (theme) root.dataset.theme = theme;
      else delete root.dataset.theme;
      root.style.setProperty('--read-scale', scale);
      $$('[data-choice]', reader).forEach(button => button.setAttribute('aria-pressed', String(button.dataset.choice === theme)));
      $('.reader__value', reader).textContent = `${Math.round(scale * 100)}%`;
      $$('[data-size]', reader).forEach(button => {
        button.disabled = scales[scales.indexOf(scale) + Number(button.dataset.size)] === undefined;
      });
      writeMemory({ theme, scale });
    };
    const setPanel = show => {
      panel.hidden = !show;
      open.setAttribute('aria-expanded', String(show));
    };
    const setFocus = show => {
      root.toggleAttribute('data-focus', show);
      focus.setAttribute('aria-pressed', String(show));
    };
    const saveProgress = () => {
      if (lastRead < .03) return;
      const articles = readMemory().articles || {};
      const done = articles[slug]?.done || lastRead > .97;
      writeMemory({ articles: { ...articles, [slug]: { read: Number(lastRead.toFixed(3)), done, time: Date.now() } } });
    };

    open.addEventListener('click', () => setPanel(panel.hidden));
    focus.addEventListener('click', () => setFocus(!root.hasAttribute('data-focus')));
    $$('[data-choice]', reader).forEach(button => {
      button.addEventListener('click', () => {
        theme = button.dataset.choice;
        applySettings();
      });
    });
    $$('[data-size]', reader).forEach(button => {
      button.addEventListener('click', () => {
        scale = scales[scales.indexOf(scale) + Number(button.dataset.size)];
        applySettings();
      });
    });
    addEventListener('click', event => {
      if (!panel.hidden && !reader.contains(event.target)) setPanel(false);
    });
    addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      if (!panel.hidden) {
        setPanel(false);
        open.focus();
      } else {
        setFocus(false);
      }
    });

    // The header and, on phones, the tools step aside while reading downwards.
    let lastY = scrollY;
    addEventListener('scroll', () => {
      const moved = scrollY - lastY;
      if (Math.abs(moved) < 8) return;
      root.classList.toggle('is-reading-on', moved > 0 && scrollY > 320 && panel.hidden);
      lastY = scrollY;
    }, { passive: true });

    followReading = (read, distance) => {
      lastRead = read;
      scrollable = distance;
      ring.style.strokeDashoffset = 100 - read * 100;
      left.textContent = read > .97 ? 'Ολοκληρώθηκε' : read < .02 ? `${minutes} ${minutes === '1' ? 'λεπτό' : 'λεπτά'} ανάγνωσης` : timeLeft(Number(minutes), read);
      if (read > .1) resume.hidden = true;
      if (Date.now() - savedAt > 800) {
        savedAt = Date.now();
        saveProgress();
      }
    };
    addEventListener('pagehide', saveProgress);

    // Offer to continue, without moving the page by itself.
    const saved = readMemory().articles?.[slug];
    if (saved && !saved.done && saved.read > .05 && !location.hash && scrollY < 100) {
      resume.hidden = false;
      resume.textContent = `Συνέχεια από το ${Math.round(saved.read * 100)}%`;
      resume.addEventListener('click', () => {
        scrollTo({ top: saved.read * scrollable + $('.prose').getBoundingClientRect().top + scrollY - 120, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
        resume.hidden = true;
      });
    }
    applySettings();
  }

  /* Article cards: the clicked cover grows into the article's banner (see the CSS) */
  let openingCover = null;
  $$('.post__title a').forEach(link => {
    link.addEventListener('click', () => {
      if (openingCover) openingCover.style.viewTransitionName = '';
      const banner = $('.article__cover');
      if (banner) banner.style.viewTransitionName = 'none';
      openingCover = link.closest('.post').querySelector('.cover');
      openingCover.style.viewTransitionName = 'article-cover';
    });
  });
  // A cover already hidden behind the sheet must not jump above it while leaving.
  addEventListener('pageswap', () => {
    if (scrollY < innerHeight * .4) return;
    $$('.article__cover, .article__intro, .article__sheet').forEach(part => {
      part.style.viewTransitionName = 'none';
    });
  });

  /* Article: reading progress, and the contents link of the section in view */
  const progress = $('.read-progress');
  const prose = $('.prose');
  if (progress && prose) {
    const start = 120; // the text counts as started once it reaches the header
    trackScroll(() => {
      const rect = prose.getBoundingClientRect();
      const distance = Math.max(1, rect.height - innerHeight + start);
      const read = clamp((start - rect.top) / distance, 0, 1);
      progress.style.setProperty('--read', read.toFixed(4));
      followReading(read, distance);
    });
  }
  const contents = $$('.toc a');
  if (contents.length && 'IntersectionObserver' in window) {
    const spy = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        contents.forEach(link => link.classList.toggle('is-active', link.hash === `#${entry.target.id}`));
      });
    }, { rootMargin: '-15% 0px -75% 0px' });
    contents.forEach(link => spy.observe($(link.hash)));
  }

  /* Service links preselect the matching subject in the contact form */
  const subject = $('#f-subject');
  $$('[data-service]').forEach(link => {
    link.addEventListener('click', () => {
      const option = subject && [...subject.options].find(item => item.text === link.dataset.service);
      if (option) subject.value = option.value;
    });
  });

  /* Contact form: accessible validation and an honest submission state */
  const form = $('#contact-form');
  if (form) {
    form.noValidate = true;
    const status = $('#form-status');
    const submit = $('.form__submit', form);
    const submitLabel = $('.form__submit-label', form);
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    const rules = {
      name: value => (value.trim().length >= 2 ? '' : 'Συμπληρώστε το ονοματεπώνυμό σας.'),
      email: value => {
        if (!value.trim()) return 'Συμπληρώστε τη διεύθυνση email σας.';
        return emailPattern.test(value.trim()) ? '' : 'Ελέγξτε τη διεύθυνση email (π.χ. onoma@example.gr).';
      },
      phone: value => (!value.trim() || /^\+?[\d\s().-]{6,}$/.test(value.trim()) ? '' : 'Ελέγξτε τον αριθμό τηλεφώνου.'),
      message: value => {
        if (!value.trim()) return 'Γράψτε μας το μήνυμά σας.';
        return value.trim().length >= 10 ? '' : 'Το μήνυμα χρειάζεται τουλάχιστον 10 χαρακτήρες.';
      },
      consent: (value, input) => (input.checked ? '' : 'Χρειαζόμαστε τη συγκατάθεσή σας για να σας απαντήσουμε.')
    };

    const validate = name => {
      const input = form.elements[name];
      const message = rules[name](input.value, input);
      input.closest('.field').classList.toggle('is-invalid', Boolean(message));
      if (message) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
      document.getElementById(`${input.id}-error`).textContent = message;
      return !message;
    };

    Object.keys(rules).forEach(name => {
      const input = form.elements[name];
      const isInvalid = () => input.closest('.field').classList.contains('is-invalid');
      input.addEventListener('blur', () => {
        if (input.type !== 'checkbox' && (input.value || isInvalid() || form.dataset.attempted)) validate(name);
      });
      input.addEventListener(input.type === 'checkbox' ? 'change' : 'input', () => { if (isInvalid()) validate(name); });
    });

    const setStatus = (type, html) => {
      status.className = type ? `form__status is-${type}` : 'form__status';
      status.innerHTML = html;
    };

    form.addEventListener('submit', async event => {
      event.preventDefault();
      form.dataset.attempted = 'true';
      const invalid = Object.keys(rules).filter(name => !validate(name));
      if (invalid.length) {
        setStatus('error', `${icon('alert')}<span>Ελέγξτε τα πεδία που επισημαίνονται και δοκιμάστε ξανά.</span>`);
        form.elements[invalid[0]].focus();
        return;
      }

      submit.disabled = true;
      submitLabel.textContent = 'Αποστολή…';
      setStatus('', '');
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      try {
        const response = await fetch(form.action, {
          method: 'POST',
          body: new FormData(form),
          headers: { Accept: 'application/json' },
          signal: controller.signal
        });
        const result = await response.json().catch(() => null);
        // Success is shown only when the server confirms the message was sent.
        if (!response.ok || !result || result.ok !== true) throw new Error('Message not sent');
        form.reset();
        delete form.dataset.attempted;
        setStatus('success', `${icon('check')}<span><strong>Το μήνυμά σας στάλθηκε.</strong> Θα επικοινωνήσουμε μαζί σας το συντομότερο δυνατό.</span>`);
      } catch {
        setStatus('error', `${icon('alert')}<span><strong>Το μήνυμα δεν στάλθηκε.</strong> Δοκιμάστε ξανά σε λίγο ή επικοινωνήστε απευθείας μαζί μας στο <a href="tel:+302104810111">210 481 0111</a> ή στο <a href="mailto:info@analiseto.gr">info@analiseto.gr</a>.</span>`);
      } finally {
        clearTimeout(timer);
        submit.disabled = false;
        submitLabel.textContent = 'Αποστολή μηνύματος';
      }
    });
  }

  $$('[data-year]').forEach(element => { element.textContent = String(new Date().getFullYear()); });
})();
