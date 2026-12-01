// llms.txt and llms-full.txt: the site in Markdown, for AI assistants (the format: llmstxt.org).
// Both are made from index.html and the articles, so they say only what the pages say and
// can't go out of date. tools/build-blog.mjs writes them. A part that isn't on the page is left
// out: these files must never be what stops a deployment.
import { HUB, PRIVACY, SITE, greekDate } from './site-parts.mjs';

const VOID = new Set(['br', 'hr', 'img', 'input', 'link', 'meta', 'source']);
const UNREAD = new Set(['button', 'figure', 'form', 'img', 'noscript', 'picture', 'script', 'style', 'svg', 'template']);
const CALLS_TO_ACTION = /\b(btn|link-arrow|svc__link|post__link)\b/;
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: '\'', nbsp: ' ' };

const decode = text => text.replace(/&(?:#(\d+)|#x([0-9a-f]+)|([a-z]+));/gi, (all, decimal, hex, name) => {
  if (name) return ENTITIES[name.toLowerCase()] ?? all;
  const code = decimal ? Number(decimal) : parseInt(hex, 16);
  return code === 160 ? ' ' : String.fromCodePoint(code);
});
const attribute = (node, name) => decode(node.attributes.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1] ?? '');

// A page as a tree. Enough for this site's own pages, which are well formed.
function parse(html) {
  const root = { tag: '', attributes: '', children: [] };
  const open = [root];
  const token = /<!--[\s\S]*?-->|<\/([a-z][\w-]*)\s*>|<([a-z][\w-]*)((?:"[^"]*"|[^">])*)>|[^<]+/gi;
  for (const [found, closing, tag, rest] of html.matchAll(token)) {
    if (found.startsWith('<!--')) continue;
    if (closing) {
      const at = open.map(node => node.tag).lastIndexOf(closing);
      if (at > 0) open.length = at;
    } else if (tag) {
      const node = { tag, attributes: ` ${rest.replace(/\/$/, '')}`, children: [] };
      open.at(-1).children.push(node);
      if (!VOID.has(tag) && !rest.endsWith('/')) open.push(node);
    } else {
      open.at(-1).children.push({ text: decode(found) });
    }
  }
  return root;
}

const find = (node, matches) => (node.text === undefined && matches(node) ? node : (node.children || []).reduce((seen, child) => seen || find(child, matches), null));
const byId = (tree, id) => find(tree, node => attribute(node, 'id') === id);

// What a visitor reads: not drawings, controls, or anything kept from screen readers.
const unread = node => UNREAD.has(node.tag) || /\s(hidden|aria-hidden="true")(\s|$)/.test(`${node.attributes} `)
  || /\b(visually-hidden|eyebrow|services__cta|svc--cta)\b/.test(attribute(node, 'class')) || (node.tag === 'a' && CALLS_TO_ACTION.test(attribute(node, 'class')));
const hasClass = (node, name) => attribute(node, 'class').split(/\s+/).includes(name);
const squeeze = text => text.replace(/\s+/g, ' ').trim();

function inline(node) {
  if (node.text !== undefined) return node.text;
  if (unread(node)) return '';
  const inside = node.children.map(inline).join('');
  if (node.tag === 'br') return ' ';
  if (node.tag === 'strong') return `**${squeeze(inside)}**: `;
  const href = node.tag === 'a' ? attribute(node, 'href') : '';
  if (/^(https?:|mailto:)/.test(href)) return `[${squeeze(inside)}](${href})`;
  return inside;
}
const line = node => squeeze(inline(node)).replace(/\s+([.,;·])/g, '$1');
const words = node => squeeze(node.children.map(inline).join(''));

// The Markdown blocks of a part of the page. Headings move down one level for the file's own title.
function blocks(node, out = []) {
  if (node.text !== undefined || unread(node)) return out;
  const heading = node.tag.match(/^h([1-4])$/)?.[1];
  if (heading) {
    out.push(`${'#'.repeat(Math.max(2, Number(heading)))} ${line(node)}`);
  } else if (node.tag === 'summary') {
    out.push(`### ${line(node)}`);
  } else if (node.tag === 'p') {
    if (line(node)) out.push(line(node));
  } else if (node.tag === 'ul' || node.tag === 'ol') {
    const items = node.children.filter(child => child.tag === 'li' && !unread(child));
    const label = attribute(node, 'aria-label');
    if (hasClass(node, 'chips')) {
      out.push(`${label ? `${label}: ` : ''}${items.map(line).join(', ')}`.replace(/\.?$/, '.'));
    } else if (items.some(item => find(item, child => /^h[1-4]$/.test(child.tag)))) {
      if (label) out.push(`${label}:`);
      items.forEach(item => item.children.forEach(child => blocks(child, out)));
    } else if (items.length) out.push(items.map((item, index) => `${node.tag === 'ol' ? `${index + 1}.` : '-'} ${line(item)}`).join('\n'));
  } else {
    node.children.forEach(child => blocks(child, out));
  }
  return out;
}

const section = (tree, id) => {
  const part = byId(tree, id);
  if (!part) return [];
  // The part's name on the page («Υπηρεσίες») comes before its headline, which rarely names it.
  const name = find(part, node => hasClass(node, 'eyebrow'));
  return blocks(part).map(block => (name && block.startsWith('## ') ? `## ${words(name)}: ${block.slice(3)}` : block));
};

// The nine services in the page's order, each with the sentence or the points on its card.
const services = tree => {
  const cards = [];
  const walk = node => {
    if (node.text !== undefined) return;
    if (node.tag === 'article' && attribute(node, 'id').startsWith('svc-')) cards.push(node);
    else node.children.forEach(walk);
  };
  const part = byId(tree, 'ypiresies');
  if (part) walk(part);
  const all = (node, matches, found = []) => {
    if (node.text !== undefined) return found;
    if (matches(node)) found.push(node);
    node.children.forEach(child => all(child, matches, found));
    return found;
  };
  return cards.map(node => {
    const asked = find(node, child => /\sdata-service="/.test(child.attributes));
    const title = find(node, child => /^h[34]$/.test(child.tag));
    const service = asked ? attribute(asked, 'data-service') : title ? line(title) : '';
    const text = find(node, child => hasClass(child, 'svc__text') || hasClass(child, 'hr__lead'));
    const list = find(node, child => hasClass(child, 'svc__list'));
    const points = [...(list ? list.children.filter(child => child.tag === 'li') : []), ...all(node, child => hasClass(child, 'hr__offer-title'))].map(line);
    return { id: attribute(node, 'id'), service, about: [text && line(text), points.join(' · ')].filter(Boolean).join(' ') };
  }).filter(card => card.service);
};

export function llmsFiles(home, posts) {
  const main = home.match(/<main[\s\S]*<\/main>/)?.[0];
  const data = home.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
  const firm = data && JSON.parse(data)['@graph'].find(item => item['@id']?.endsWith('#firm'));
  if (!main || !firm) return {};
  const tree = parse(main);
  const { streetAddress, postalCode, addressLocality, addressRegion } = firm.address;
  const facts = [
    `- Τηλέφωνο: ${firm.telephone}`,
    `- Email: ${firm.email}`,
    `- Διεύθυνση: ${streetAddress}, ${postalCode} ${addressLocality}, ${addressRegion}`,
    `- Ιστότοπος: ${SITE}`,
    ...firm.sameAs.map(address => `- LinkedIn: ${address}`)
  ].join('\n');
  const english = `In English: ${firm.alternateName[0]} (${firm.alternateName.at(-1)}) is an accounting and tax firm in Moschato, Attica, Greece, for businesses of every size: bookkeeping and tax, payroll and social insurance, employment matters, HR, financial statements, international accounting standards (IAS/IFRS) and business strategy. The site is in Greek.`;
  const top = [`# ${firm.name}`, `> ${firm.description}`, english, facts];
  const news = shown => shown.map(post => `- [${post.title}](${post.link || `${SITE}${HUB}/${post.slug}.html`}): ${post.excerpt} (${greekDate(post.date)})`).join('\n');

  const short = [
    ...top,
    `## Ο ιστότοπος\n\n${[
      `- [Όλο το κείμενο σε Markdown](${SITE}llms-full.txt): υπηρεσίες, η εταιρεία, πώς συνεργαζόμαστε, συχνές ερωτήσεις και καριέρα`,
      `- [Αρχική](${SITE}): η σελίδα της εταιρείας, με τις υπηρεσίες και τα στοιχεία επικοινωνίας`,
      `- [Ενημέρωση](${SITE}${HUB}/): φορολογικά και λογιστικά νέα, από τις δημοσιεύσεις της εταιρείας στο LinkedIn`,
      `- [Συχνές ερωτήσεις](${SITE}#syxnes-erotiseis): απαντήσεις για υπηρεσίες, ενημέρωση, απόρρητο και γραφεία`,
      `- [Επικοινωνία](${SITE}#epikoinonia): τηλέφωνο, email, διεύθυνση και φόρμα`,
      `- [Πολιτική απορρήτου](${SITE}${PRIVACY}): πώς χρησιμοποιούνται τα στοιχεία των επισκεπτών`
    ].join('\n')}`,
    `## Υπηρεσίες\n\n${services(tree).map(({ id, service, about }) => `- [${service}](${SITE}#${id}): ${about}`).join('\n')}`,
    ...(posts.length ? [`## Πρόσφατες δημοσιεύσεις\n\n${news(posts.slice(0, 5))}`] : [])
  ];
  const full = [
    ...top,
    ...['ypiresies', 'etaireia', 'synergasia', 'syxnes-erotiseis', 'kariera'].flatMap(id => section(tree, id)),
    ...(posts.length ? ['## Ενημέρωση', news(posts)] : [])
  ];
  return { 'llms.txt': `${short.join('\n\n')}\n`, 'llms-full.txt': `${full.join('\n\n')}\n` };
}
