/* Contact form: accessible validation, the spam check and an honest submission state.
   Success is shown only when the server confirms that the message was sent. */
(() => {
  const { $, icon } = window.Site;

  const form = $('#contact-form');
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

  /* Cloudflare Turnstile. Its script loads only when someone starts on the form, so other
     visitors never reach it. Most people never see it: it appears only if it needs a click.
     The server makes the real decision: see worker/contact.js. */
  const check = $('#form-check');
  let widget = null, checkStarted = false, checkBroken = location.protocol === 'file:';

  const startCheck = () => {
    if (checkStarted || checkBroken) return;
    checkStarted = true;
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.addEventListener('error', () => { checkBroken = true; });
    script.addEventListener('load', () => {
      widget = window.turnstile.render(check, {
        sitekey: check.dataset.sitekey,
        appearance: 'interaction-only',
        size: check.offsetWidth < 300 ? 'compact' : 'flexible',
        language: 'el',
        theme: 'light',
        'response-field': false,
        'before-interactive-callback': () => check.classList.add('is-visible'),
        'after-interactive-callback': () => check.classList.remove('is-visible'),
        'error-callback': () => { checkBroken = true; }
      });
    });
    document.head.append(script);
  };
  form.addEventListener('focusin', startCheck);

  // Usually ready long before someone presses send. A visible challenge waits for their click.
  const checkToken = async () => {
    startCheck();
    for (let waited = 0; !checkBroken && waited < (check.classList.contains('is-visible') ? 60000 : 8000); waited += 200) {
      const token = widget !== null && window.turnstile.getResponse(widget);
      if (token) return token;
      await new Promise(resolve => setTimeout(resolve, 200));
    }
    return '';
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
    const body = new FormData(form);
    body.set('cf-turnstile-response', await checkToken());
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(form.action, {
        method: 'POST',
        body,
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
      if (widget !== null) window.turnstile.reset(widget); // a token works only once
      submit.disabled = false;
      submitLabel.textContent = 'Αποστολή μηνύματος';
    }
  });
})();
