/* Contact form: accessible validation, then the visitor's own email app opens with the message
   ready. Nothing is sent from here, and whether an app opened can't be known, so the page never
   says a message was sent: it says where to press send, and offers other ways. */
(() => {
  const { $, icon } = window.Site;

  const form = $('#contact-form');
  form.noValidate = true;
  const status = $('#form-status');
  const others = $('#form-others');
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

  // Resolves to whether the text really reached the clipboard.
  const copy = async text => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  };

  const windows = /Windows/.test(navigator.userAgent);
  let draft = null, openedAt = 0;

  form.addEventListener('submit', async event => {
    event.preventDefault();
    form.dataset.attempted = 'true';
    const invalid = Object.keys(rules).filter(name => !validate(name));
    if (invalid.length) {
      others.hidden = true;
      setStatus('error', `${icon('alert')}<span>Ελέγξτε τα πεδία που επισημαίνονται και δοκιμάστε ξανά.</span>`);
      form.elements[invalid[0]].focus();
      return;
    }
    if (Date.now() - openedAt < 1500) return; // a double click opens one email, not two
    openedAt = Date.now();

    draft = window.EmailDraft.draft(Object.fromEntries(new FormData(form)), { windows });
    $('#form-gmail').href = draft.gmail;
    $('#form-outlook').href = draft.outlook;
    // The copy comes first: it needs this page in front, and the email app takes over.
    const copied = draft.paste && await copy(draft.message);
    location.href = draft.href;
    others.hidden = false;

    if (!draft.paste) {
      setStatus('ready', `${icon('mail')}<span><strong>Το email σας είναι έτοιμο.</strong> Ελέγξτε το στην εφαρμογή email που άνοιξε και πατήστε «Αποστολή». Το μήνυμα φεύγει μόνο από εκεί.</span>`);
    } else if (copied) {
      setStatus('ready', `${icon('mail')}<span><strong>Το email σας είναι σχεδόν έτοιμο.</strong> Το μήνυμά σας είναι μεγάλο, γι' αυτό το αντιγράψαμε: στο email που άνοιξε βάλτε τον κέρσορα κάτω από τον χαιρετισμό, πατήστε Ctrl+V και μετά «Αποστολή».</span>`);
    } else {
      setStatus('ready', `${icon('mail')}<span><strong>Το email σας είναι σχεδόν έτοιμο.</strong> Το μήνυμά σας είναι μεγάλο για να περάσει μόνο του: αντιγράψτε το από το πεδίο «Μήνυμα», επικολλήστε το στο email που άνοιξε και πατήστε «Αποστολή».</span>`);
    }
  });

  $('#form-copy').addEventListener('click', async () => {
    if (await copy(draft.text)) {
      setStatus('ready', `${icon('check')}<span><strong>Το email αντιγράφηκε.</strong> Επικολλήστε το σε ένα νέο μήνυμα προς το info@analiseto.gr και στείλτε το από εκεί.</span>`);
    } else {
      setStatus('error', `${icon('alert')}<span><strong>Η αντιγραφή δεν έγινε.</strong> Γράψτε μας στο <a href="mailto:info@analiseto.gr">info@analiseto.gr</a> ή καλέστε μας στο <a href="tel:+302104810111">210 481 0111</a>.</span>`);
    }
  });
})();
