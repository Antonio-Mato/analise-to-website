/* The email a visitor's message becomes. contact.js reads the form and opens it in their own
   email app. These functions only turn the fields into text and addresses: nothing here is
   sent or stored. */
window.EmailDraft = (() => {
  const TO = 'info@analiseto.gr';

  /* Windows hands an email app an address of about 2,000 characters at most, and a Greek letter
     takes six of them. A longer message is copied instead, to be pasted where this line is. */
  const WINDOWS_LIMIT = 2000;
  const PASTE_HERE = '[Επικολλήστε εδώ το μήνυμά σας: Ctrl+V]';

  // Half of a two-part character, as from a cut emoji, can't go in an address.
  const whole = text => text.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]|[\uD800-\uDFFF]/g, found => (found.length === 2 ? found : ''));
  const oneLine = text => whole(text || '').replace(/\s+/g, ' ').trim();
  const lines = text => whole(text || '').replace(/\r\n?/g, '\n').trim().replace(/\n/g, '\r\n');

  const tidy = fields => ({
    name: oneLine(fields.name),
    email: oneLine(fields.email),
    phone: oneLine(fields.phone),
    subject: oneLine(fields.subject),
    message: lines(fields.message)
  });

  const letter = (fields, hour, message) => [
    hour < 12 ? 'Καλημέρα σας,' : 'Καλησπέρα σας,',
    '',
    message,
    '',
    'Με εκτίμηση,',
    fields.name,
    ...(fields.phone ? [`Τηλέφωνο: ${fields.phone}`] : []),
    `Email: ${fields.email}`
  ].join('\r\n');

  const address = (base, values) => base + Object.entries(values).map(([key, value]) => `${key}=${encodeURIComponent(value)}`).join('&');

  /* href opens the visitor's email app. With paste set, the message was too long for Windows:
     it has to be copied, and the email says where to paste it. The other ways carry all of it. */
  const draft = (entered, { windows = false, hour = new Date().getHours() } = {}) => {
    const fields = tidy(entered);
    const subject = `${fields.subject} | analiseto.gr`;
    const body = letter(fields, hour, fields.message);
    const app = text => address(`mailto:${TO}?`, { subject, body: text });
    const paste = windows && app(body).length > WINDOWS_LIMIT;
    return {
      href: app(paste ? letter(fields, hour, PASTE_HERE) : body),
      paste,
      message: fields.message,
      text: `Προς: ${TO}\r\nΘέμα: ${subject}\r\n\r\n${body}`,
      gmail: address('https://mail.google.com/mail/?view=cm&fs=1&', { to: TO, su: subject, body }),
      outlook: address('https://outlook.live.com/mail/0/deeplink/compose?', { to: TO, subject, body })
    };
  };

  return { draft, WINDOWS_LIMIT };
})();
