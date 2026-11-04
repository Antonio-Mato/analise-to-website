// The contact form's server side, on Cloudflare Workers: POST /api/contact. No packages.
//
// Answers JSON to the page's script ({"ok": true} only when the mail service accepted the
// message) and a simple Greek page when JavaScript is off. Nothing is stored, and the logs
// hold only an outcome word, never what someone wrote.
//
// Settings are in wrangler.jsonc. Two values are secrets, held by Cloudflare, never in a file here:
//   TURNSTILE_SECRET_KEY  from the Turnstile widget in the Cloudflare dashboard
//   RESEND_API_KEY        a key from resend.com, limited to sending from one domain

const SITE_NAME = 'ΑΜ Ανάλυσέ το';
const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const MAX_BODY_BYTES = 32 * 1024;
const MAX_TOKEN_LENGTH = 2048;
const SUBJECTS = [
  'Γενική ερώτηση',
  'Έναρξη επιχείρησης',
  'Εταιρικές υποχρεώσεις & ΓΕΜΗ',
  'Λογιστική & φορολογία',
  'Μισθοδοσία – Ασφαλιστικά',
  'Εργατικά & ΕΡΓΑΝΗ',
  'Οικονομικές καταστάσεις & αναφορές',
  'Επιχειρηματική στρατηγική',
  'Διεθνή Λογιστικά Πρότυπα',
  'HR & ανθρώπινο δυναμικό'
];

const NOT_SENT = 'Το μήνυμα δεν στάλθηκε. Δοκιμάστε ξανά ή επικοινωνήστε μαζί μας στο 210 481 0111 ή στο info@analiseto.gr.';
const CONTROL_CHARACTERS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const EMAIL = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/i;
const PHONE = /^\+?[\d\s().-]{6,30}$/;

const REPLY_HEADERS = {
  'Cache-Control': 'no-store',
  'Content-Security-Policy': "default-src 'none'; style-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Content-Type-Options': 'nosniff'
};

const escapeHtml = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const textLength = value => [...value].length;

const replyPage = (ok, message) => {
  const title = ok ? 'Το μήνυμά σας στάλθηκε' : 'Το μήνυμα δεν στάλθηκε';
  return '<!doctype html><html lang="el"><head><meta charset="utf-8">'
    + '<meta name="viewport" content="width=device-width, initial-scale=1">'
    + `<title>${title} | ${SITE_NAME}</title>`
    + '<link rel="stylesheet" href="/assets/css/site.css"></head>'
    + '<body class="form-reply">'
    + `<h1>${title}</h1><p>${escapeHtml(message)}</p>`
    + '<p><a href="/#epikoinonia">Επιστροφή στον ιστότοπο</a></p>'
    + '</body></html>';
};

function reply(request, outcome, ok, status, message, headers = {}) {
  console.log(JSON.stringify({ form: outcome }));
  const wantsJson = (request.headers.get('Accept') || '').toLowerCase().includes('application/json');
  if (wantsJson) return Response.json({ ok, message }, { status, headers: { ...REPLY_HEADERS, ...headers } });
  return new Response(replyPage(ok, message), { status, headers: { ...REPLY_HEADERS, ...headers, 'Content-Type': 'text/html; charset=utf-8' } });
}

function field(form, name) {
  const value = form.get(name);
  return typeof value === 'string' ? value.replace(CONTROL_CHARACTERS, '').trim() : '';
}

const singleLine = value => value.replace(/[\r\n\t]+/g, ' ').trim();

function readMessage(form) {
  const subject = field(form, 'subject');
  return {
    name: singleLine(field(form, 'name')),
    email: singleLine(field(form, 'email')),
    phone: singleLine(field(form, 'phone')),
    subject: SUBJECTS.includes(subject) ? subject : SUBJECTS[0],
    message: field(form, 'message').replace(/\r\n/g, '\n'),
    consent: field(form, 'consent')
  };
}

function invalidFields({ name, email, phone, message, consent }) {
  const fields = [];
  if (textLength(name) < 2 || textLength(name) > 100) fields.push('ονοματεπώνυμο');
  if (textLength(email) > 160 || !EMAIL.test(email)) fields.push('email');
  if (phone && !PHONE.test(phone)) fields.push('τηλέφωνο');
  if (textLength(message) < 10 || textLength(message) > 5000) fields.push('μήνυμα');
  if (consent !== 'yes') fields.push('συγκατάθεση');
  return fields;
}

// The widget in the browser proves nothing by itself: only this check on the server counts.
async function passedCheck(token, request, env, origins) {
  if (!token || token.length > MAX_TOKEN_LENGTH) return false;
  const answer = await fetch(SITEVERIFY, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ secret: env.TURNSTILE_SECRET_KEY, response: token, remoteip: request.headers.get('CF-Connecting-IP') }),
    signal: AbortSignal.timeout(5000)
  });
  const result = await answer.json();
  return result.success === true && origins.some(origin => new URL(origin).hostname === result.hostname);
}

async function sendMessage({ name, email, phone, subject, message }, env) {
  const received = new Date().toLocaleString('en-GB', { timeZone: 'Europe/Athens', dateStyle: 'short', timeStyle: 'short' }).replace(',', '');
  const answer = await fetch(env.MAIL_API, {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: env.MAIL_FROM,
      to: [env.MAIL_TO],
      reply_to: email,
      subject: `Μήνυμα από τον ιστότοπο: ${subject}`,
      text: 'Νέο μήνυμα από τη φόρμα επικοινωνίας του analiseto.gr\n\n'
        + `Ονοματεπώνυμο: ${name}\nEmail: ${email}\nΤηλέφωνο: ${phone || '—'}\nΘέμα: ${subject}\n\n`
        + `Μήνυμα:\n${message}\n\n— Ελήφθη στις ${received}\n`
    }),
    signal: AbortSignal.timeout(8000)
  });
  return answer.ok;
}

async function handleForm(request, env) {
  if (request.method !== 'POST') {
    return reply(request, 'wrong-method', false, 405, 'Η φόρμα δέχεται μόνο αποστολές μέσω του ιστότοπου.', { Allow: 'POST' });
  }
  const origins = env.SITE_ORIGINS.split(',');
  const origin = request.headers.get('Origin');
  if (origin && !origins.includes(origin)) return reply(request, 'foreign-origin', false, 403, NOT_SENT);

  const size = Number(request.headers.get('Content-Length'));
  if (!(size > 0 && size <= MAX_BODY_BYTES)) return reply(request, 'size', false, 413, NOT_SENT);
  const form = await request.formData().catch(() => null);
  if (!form) return reply(request, 'unreadable', false, 400, NOT_SENT);

  // Hidden field that people never see; automated spam tends to fill it.
  if (field(form, 'website')) return reply(request, 'trap', false, 400, 'Το μήνυμα δεν στάλθηκε. Επικοινωνήστε μαζί μας στο 210 481 0111.');

  const message = readMessage(form);
  const invalid = invalidFields(message);
  if (invalid.length) return reply(request, 'invalid', false, 422, `Ελέγξτε τα πεδία: ${invalid.join(', ')}.`);

  // With no mail account set up nothing can be delivered, so what they typed goes nowhere.
  if (!env.RESEND_API_KEY) return reply(request, 'mail-not-set-up', false, 503, NOT_SENT);

  if (!await passedCheck(field(form, 'cf-turnstile-response'), request, env, origins)) {
    return reply(request, 'check-failed', false, 403, NOT_SENT);
  }
  if (!await sendMessage(message, env)) return reply(request, 'mail-refused', false, 502, NOT_SENT);
  return reply(request, 'sent', true, 200, 'Το μήνυμά σας στάλθηκε. Θα επικοινωνήσουμε μαζί σας το συντομότερο δυνατό.');
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/api/contact') return reply(request, 'not-found', false, 404, 'Η σελίδα δεν βρέθηκε.');
    try {
      return await handleForm(request, env);
    } catch {
      // Turnstile or the mail service could not be reached: the message was not sent.
      return reply(request, 'unavailable', false, 503, NOT_SENT);
    }
  }
};
