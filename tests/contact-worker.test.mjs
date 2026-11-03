// The contact form's server side. Turnstile and the mail service are stand-ins here, so
// no test reaches a real service and nothing is sent.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import worker from '../worker/contact.js';
import { ROOT } from './helpers.mjs';

const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const env = {
  SITE_ORIGINS: 'https://analiseto.gr,https://www.analiseto.gr',
  MAIL_API: 'https://mail.example/emails',
  MAIL_FROM: 'Site <no-reply@forms.analiseto.gr>',
  MAIL_TO: 'info@analiseto.gr',
  TURNSTILE_SECRET_KEY: 'turnstile-test-secret',
  RESEND_API_KEY: 'mail-test-key'
};
const goodForm = {
  name: 'Μαρία Παπαδοπούλου',
  email: 'maria@example.gr',
  phone: '210 123 4567',
  subject: 'Μισθοδοσία – Ασφαλιστικά',
  message: 'Θα ήθελα πληροφορίες για τη μισθοδοσία της επιχείρησής μου.',
  consent: 'yes',
  website: '',
  'cf-turnstile-response': 'a-valid-token'
};

let calls, checkAnswer, mailAnswer, logged;
const realFetch = globalThis.fetch, realLog = console.log;

beforeEach(() => {
  calls = { check: [], mail: [] };
  checkAnswer = () => Response.json({ success: true, hostname: 'analiseto.gr' });
  mailAnswer = () => Response.json({ id: 'sent' });
  logged = [];
  console.log = line => logged.push(String(line));
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    if (url === SITEVERIFY) {
      calls.check.push(body);
      return checkAnswer(body);
    }
    if (url === env.MAIL_API) {
      calls.mail.push({ body, authorization: init.headers.Authorization });
      return mailAnswer(body);
    }
    throw new Error(`Unexpected request to ${url}`);
  };
});

afterEach(() => {
  globalThis.fetch = realFetch;
  console.log = realLog;
});

const ask = (url, init, settings = env) => worker.fetch(new Request(`https://analiseto.gr${url}`, init), settings);

async function post(fields, headers = {}, settings = env) {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.append(name, value);
  const encoded = new Response(form);
  const body = await encoded.arrayBuffer();
  return ask('/api/contact', {
    method: 'POST',
    body,
    headers: {
      Accept: 'application/json',
      Origin: 'https://analiseto.gr',
      'Content-Type': encoded.headers.get('Content-Type'),
      'Content-Length': String(body.byteLength),
      ...headers
    }
  }, settings);
}

const noServiceCalled = () => assert.deepEqual(calls, { check: [], mail: [] });

test('a valid message is checked once, sent once and confirmed', async () => {
  const response = await post(goodForm);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).ok, true);
  assert.equal(calls.check.length, 1);
  assert.equal(calls.check[0].secret, env.TURNSTILE_SECRET_KEY);
  assert.equal(calls.check[0].response, 'a-valid-token');
  assert.equal(calls.mail.length, 1);
  const { body, authorization } = calls.mail[0];
  assert.equal(authorization, `Bearer ${env.RESEND_API_KEY}`);
  assert.deepEqual(body.to, ['info@analiseto.gr']);
  assert.equal(body.from, env.MAIL_FROM);
  assert.equal(body.reply_to, 'maria@example.gr');
  assert.equal(body.subject, 'Μήνυμα από τον ιστότοπο: Μισθοδοσία – Ασφαλιστικά');
  assert.match(body.text, /Ονοματεπώνυμο: Μαρία Παπαδοπούλου\n/);
  assert.match(body.text, /Μήνυμα:\nΘα ήθελα πληροφορίες/);
});

test('without JavaScript the visitor gets a Greek page, not JSON', async () => {
  const response = await post(goodForm, { Accept: 'text/html' });
  assert.match(response.headers.get('Content-Type'), /^text\/html/);
  const page = await response.text();
  assert.match(page, /Το μήνυμά σας στάλθηκε/);
  assert.match(page, /lang="el"/);
});

test('every reply is uncacheable and carries the security headers', async () => {
  for (const response of [await post(goodForm), await post({ ...goodForm, name: '' }), await ask('/api/contact')]) {
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    assert.equal(response.headers.get('X-Content-Type-Options'), 'nosniff');
    assert.match(response.headers.get('Content-Security-Policy'), /frame-ancestors 'none'/);
  }
});

test('only POST is accepted', async () => {
  for (const method of ['GET', 'HEAD', 'PUT', 'DELETE', 'OPTIONS']) {
    const response = await ask('/api/contact', { method, headers: { Accept: 'application/json' } });
    assert.equal(response.status, 405, method);
    assert.equal(response.headers.get('Allow'), 'POST');
  }
  noServiceCalled();
});

test('other addresses are not found', async () => {
  assert.equal((await ask('/api/other')).status, 404);
  assert.equal((await ask('/')).status, 404);
  noServiceCalled();
});

test('a form posted from another site is refused', async () => {
  for (const Origin of ['https://attacker.example', 'https://analiseto.gr.attacker.example', 'http://analiseto.gr', 'null']) {
    assert.equal((await post(goodForm, { Origin })).status, 403, Origin);
  }
  noServiceCalled();
});

test('a body with no declared length, or too large, is refused unread', async () => {
  assert.equal((await post(goodForm, { 'Content-Length': '' })).status, 413);
  assert.equal((await post(goodForm, { 'Content-Length': '40000' })).status, 413);
  assert.equal((await post(goodForm, { 'Content-Length': 'many' })).status, 413);
  noServiceCalled();
});

test('a body that is not a form is refused', async () => {
  const response = await ask('/api/contact', {
    method: 'POST',
    body: '{"name":"x"}',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'Content-Length': '12' }
  });
  assert.equal(response.status, 400);
  noServiceCalled();
});

test('a filled trap field is refused before anything else', async () => {
  assert.equal((await post({ ...goodForm, website: 'https://spam.example' })).status, 400);
  noServiceCalled();
});

test('invalid fields are named, and the one-use token is not spent on them', async () => {
  const cases = [
    [{ name: 'Μ' }, 'ονοματεπώνυμο'],
    [{ name: 'Μ'.repeat(101) }, 'ονοματεπώνυμο'],
    [{ email: 'not-an-address' }, 'email'],
    [{ email: `${'a'.repeat(160)}@example.gr` }, 'email'],
    [{ phone: 'call me' }, 'τηλέφωνο'],
    [{ message: 'Σύντομο' }, 'μήνυμα'],
    [{ message: 'μ'.repeat(5001) }, 'μήνυμα'],
    [{ consent: 'no' }, 'συγκατάθεση']
  ];
  for (const [change, label] of cases) {
    const response = await post({ ...goodForm, ...change });
    assert.equal(response.status, 422, label);
    assert.match((await response.json()).message, new RegExp(label));
  }
  noServiceCalled();
});

test('the longest allowed message fits, counting letters and not bytes', async () => {
  assert.equal((await post({ ...goodForm, message: 'μ'.repeat(5000) })).status, 200);
});

test('line breaks cannot add mail headers', async () => {
  assert.equal((await post({ ...goodForm, email: 'a@example.gr\r\nBcc: victim@example.gr' })).status, 422);
  assert.equal(calls.mail.length, 0);
  await post({ ...goodForm, name: 'Μαρία\r\nBcc: victim@example.gr' });
  assert.match(calls.mail[0].body.text, /Ονοματεπώνυμο: Μαρία Bcc: victim@example\.gr\n/);
  assert.equal(calls.mail[0].body.reply_to, 'maria@example.gr');
});

test('control characters are removed from what was typed', async () => {
  await post({ ...goodForm, message: 'Καλημέρα\u0000 σας\u0007, ένα μήνυμα\r\nδεύτερη γραμμή' });
  assert.match(calls.mail[0].body.text, /Καλημέρα σας, ένα μήνυμα\nδεύτερη γραμμή/);
});

test('a subject that is not on the list becomes the first one', async () => {
  await post({ ...goodForm, subject: 'Κάτι άλλο' });
  assert.equal(calls.mail[0].body.subject, 'Μήνυμα από τον ιστότοπο: Γενική ερώτηση');
});

test('the list of subjects matches the form on the page', () => {
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  const code = readFileSync(join(ROOT, 'worker', 'contact.js'), 'utf8');
  const onPage = [...html.match(/<select[\s\S]*?<\/select>/)[0].matchAll(/<option>(.*?)<\/option>/g)].map(([, name]) => name.replaceAll('&amp;', '&'));
  const inWorker = [...code.match(/const SUBJECTS = \[([\s\S]*?)\];/)[1].matchAll(/'(.*?)'/g)].map(([, name]) => name);
  assert.deepEqual(onPage, inWorker);
});

test('an uploaded file counts as an empty field', async () => {
  const form = { ...goodForm, message: new File(['x'.repeat(50)], 'note.txt') };
  assert.equal((await post(form)).status, 422);
  noServiceCalled();
});

test('no message is sent without a token, and nothing is asked of Turnstile', async () => {
  assert.equal((await post({ ...goodForm, 'cf-turnstile-response': '' })).status, 403);
  noServiceCalled();
});

test('an absurdly long token is refused without asking Turnstile', async () => {
  assert.equal((await post({ ...goodForm, 'cf-turnstile-response': 'x'.repeat(2049) })).status, 403);
  noServiceCalled();
});

test('a token Turnstile rejects sends nothing', async () => {
  checkAnswer = () => Response.json({ success: false, 'error-codes': ['invalid-input-response'] });
  const response = await post(goodForm);
  assert.equal(response.status, 403);
  assert.equal((await response.json()).ok, false);
  assert.equal(calls.mail.length, 0);
});

test('a token made for another website sends nothing', async () => {
  checkAnswer = () => Response.json({ success: true, hostname: 'attacker.example' });
  assert.equal((await post(goodForm)).status, 403);
  assert.equal(calls.mail.length, 0);
});

test('with no Turnstile secret configured, nothing is sent', async () => {
  checkAnswer = ({ secret }) => Response.json({ success: Boolean(secret), hostname: 'analiseto.gr' });
  assert.equal((await post(goodForm, {}, { ...env, TURNSTILE_SECRET_KEY: undefined })).status, 403);
  assert.equal(calls.mail.length, 0);
});

test('with no mail key configured, success is not claimed and nothing leaves the site', async () => {
  const response = await post(goodForm, {}, { ...env, RESEND_API_KEY: undefined });
  assert.equal(response.status, 503);
  assert.equal((await response.json()).ok, false);
  assert.equal(calls.mail.length, 0);
  assert.equal(calls.check.length, 0);
});

test('if Turnstile cannot be reached, nothing is sent and the visitor is told', async () => {
  checkAnswer = () => { throw new TypeError('network'); };
  const response = await post(goodForm);
  assert.equal(response.status, 503);
  assert.equal((await response.json()).ok, false);
  assert.equal(calls.mail.length, 0);
});

test('success is never claimed when the mail service refuses', async () => {
  mailAnswer = () => Response.json({ message: 'invalid key' }, { status: 401 });
  const response = await post(goodForm);
  assert.equal(response.status, 502);
  const answer = await response.json();
  assert.equal(answer.ok, false);
  assert.match(answer.message, /δεν στάλθηκε/);
});

test('success is never claimed when the mail service cannot be reached', async () => {
  mailAnswer = () => { throw new TypeError('network'); };
  const response = await post(goodForm);
  assert.equal(response.status, 503);
  assert.equal((await response.json()).ok, false);
});

test('the logs hold an outcome word and nothing a visitor typed', async () => {
  await post(goodForm);
  await post({ ...goodForm, message: 'Σύντομο' });
  checkAnswer = () => Response.json({ success: false });
  await post(goodForm);
  assert.deepEqual(logged, ['{"form":"sent"}', '{"form":"invalid"}', '{"form":"check-failed"}']);
});

test('errors reveal no details to the visitor', async () => {
  checkAnswer = () => { throw new Error('secret-looking internal detail'); };
  const answer = await (await post(goodForm)).text();
  assert.doesNotMatch(answer, /internal detail|turnstile|stack/i);
});
