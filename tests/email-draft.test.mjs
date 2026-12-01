// The email a visitor's message becomes: what is in it, and that it always fits.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { createContext, runInContext } from 'node:vm';
import { ROOT } from './helpers.mjs';

const page = createContext({ window: {}, encodeURIComponent });
runInContext(readFileSync(join(ROOT, 'assets', 'js', 'email-draft.js'), 'utf8'), page);
const { draft, WINDOWS_LIMIT } = page.window.EmailDraft;

const filled = {
  name: 'Μαρία Παπαδοπούλου',
  email: 'maria@example.gr',
  phone: '694 123 4567',
  subject: 'Μισθοδοσία – Ασφαλιστικά',
  message: 'Θα ήθελα να μάθω το κόστος για την επιχείρησή μου.\nΕυχαριστώ.'
};
const opened = href => {
  const url = new URL(href);
  return { to: url.pathname, subject: url.searchParams.get('subject'), body: url.searchParams.get('body'), keys: [...url.searchParams.keys()] };
};
const noon = { hour: 15 };

test('the email is a letter with everything the visitor filled in', () => {
  const { href, paste } = draft(filled, noon);
  assert.equal(paste, false);
  assert.deepEqual(opened(href), {
    to: 'info@analiseto.gr',
    subject: 'Μισθοδοσία – Ασφαλιστικά | analiseto.gr',
    body: [
      'Καλησπέρα σας,', '',
      'Θα ήθελα να μάθω το κόστος για την επιχείρησή μου.', 'Ευχαριστώ.', '',
      'Με εκτίμηση,', 'Μαρία Παπαδοπούλου', 'Τηλέφωνο: 694 123 4567', 'Email: maria@example.gr'
    ].join('\r\n'),
    keys: ['subject', 'body']
  });
});

test('the greeting follows the visitor\'s clock, and no phone leaves no empty line', () => {
  const { body } = opened(draft({ ...filled, phone: '' }, { hour: 9 }).href);
  assert.match(body, /^Καλημέρα σας,\r\n/);
  assert.doesNotMatch(body, /Τηλέφωνο/);
  assert.match(body, /Με εκτίμηση,\r\nΜαρία Παπαδοπούλου\r\nEmail: maria@example\.gr$/);
});

test('spaces and line breaks survive every email app', () => {
  const { href } = draft(filled, noon);
  assert.doesNotMatch(href, /\+/, 'a plus would show as a plus');
  assert.match(href, /%0D%0A/);
  assert.doesNotMatch(href.replaceAll('%0D%0A', ''), /%0A|%0D/, 'only full line breaks');
});

test('nothing typed in a field can add a recipient or another line to the subject', () => {
  const { href } = draft({
    ...filled,
    name: 'Μαρία&cc=else@example.com&bcc=x@example.com\r\nBcc: x@example.com',
    subject: 'Θέμα\r\nCc: else@example.com?bcc=x#y',
    email: 'a@b.gr&body=other'
  }, noon);
  const { to, subject, keys } = opened(href);
  assert.equal(to, 'info@analiseto.gr');
  assert.deepEqual(keys, ['subject', 'body']);
  assert.doesNotMatch(subject, /[\r\n]/);
  assert.equal(new URL(href).hash, '');
});

test('half a character, as from a cut emoji, doesn\'t stop the email', () => {
  const { body } = opened(draft({ ...filled, message: 'Καλή συνεργασία 🙂 \ud83d και \udc4d τέλος' }, noon).href);
  assert.match(body, /Καλή συνεργασία 🙂 {2}και {2}τέλος/);
});

test('on Windows the address always fits, and a long message is pasted instead of cut', () => {
  const long = { ...filled, message: 'Καλημέρα, έχω μια ερώτηση. '.repeat(60) };
  const on = draft(long, { ...noon, windows: true });
  assert.equal(on.paste, true);
  assert.ok(on.href.length <= WINDOWS_LIMIT, `${on.href.length}`);
  const { body } = opened(on.href);
  assert.match(body, /\[Επικολλήστε εδώ το μήνυμά σας: Ctrl\+V\]/);
  assert.match(body, /Μαρία Παπαδοπούλου\r\nΤηλέφωνο: 694 123 4567\r\nEmail: maria@example\.gr$/);
  assert.doesNotMatch(body, /έχω μια ερώτηση/);
  assert.equal(on.message, long.message.trim());
  for (const way of [on.gmail, on.outlook]) assert.match(new URL(way).searchParams.get('body'), /έχω μια ερώτηση/);
  assert.match(on.text, /^Προς: info@analiseto\.gr\r\nΘέμα: Μισθοδοσία – Ασφαλιστικά \| analiseto\.gr\r\n\r\nΚαλησπέρα σας,/);
});

test('the longest fields the form accepts still fit on Windows', () => {
  const href = draft({ name: 'Ω'.repeat(100), email: `${'a'.repeat(150)}@example.gr`, phone: '+30 210 4810111 (12) 34567', subject: 'Εταιρικές υποχρεώσεις & ΓΕΜΗ', message: 'Ω'.repeat(5000) }, { ...noon, windows: true }).href;
  assert.ok(href.length <= WINDOWS_LIMIT, `${href.length}`);
});

test('elsewhere a long message goes whole', () => {
  const long = { ...filled, message: 'Καλημέρα, έχω μια ερώτηση. '.repeat(60) };
  const { href, paste } = draft(long, noon);
  assert.equal(paste, false);
  assert.ok(opened(href).body.includes(long.message.trim()));
});

test('Gmail and Outlook.com get the same email', () => {
  const { gmail, outlook } = draft(filled, noon);
  const [g, o] = [new URL(gmail), new URL(outlook)];
  assert.equal(g.host, 'mail.google.com');
  assert.equal(o.host, 'outlook.live.com');
  assert.equal(g.searchParams.get('to'), 'info@analiseto.gr');
  assert.equal(o.searchParams.get('to'), 'info@analiseto.gr');
  assert.equal(g.searchParams.get('su'), o.searchParams.get('subject'));
  assert.equal(g.searchParams.get('body'), o.searchParams.get('body'));
  assert.match(g.searchParams.get('body'), /Θα ήθελα να μάθω/);
});
