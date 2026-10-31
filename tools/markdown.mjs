// Turns an article's text into HTML. The Markdown subset articles need: headings,
// paragraphs, bold, italic, links, lists, quotes, images and dividers.
// A backslash keeps a character literal: \* in text, or at the start of a line
// that would otherwise begin a list, heading or quote.
import { esc } from './site-parts.mjs';

const LITERAL_STAR = '\uE000'; // stands in for \* until bold and italic have been handled

// Where articles may point. Anything else stops the build, so it can never reach a page.
const ALLOWED_LINK = /^(https?:|mailto:|tel:|#|\/(?!\/))/i;
const SITE_ADDRESS = /^\/(?!\/)/;

// A "/" address inside the site, written so it also opens from the folder on a computer.
const siteAddress = (url, root) => root + (url === '/' || url.startsWith('/#') ? `index.html${url.slice(1)}` : url.slice(1));

export function renderMarkdown(source, root) {
  const inline = text => esc(text.replace(/\\\*/g, LITERAL_STAR))
    .replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (all, label, url) => {
      if (!ALLOWED_LINK.test(url)) throw new Error(`The link "${url}" is not allowed. Use https:, mailto:, tel:, # or a site address starting with /.`);
      const external = /^https?:/i.test(url) ? ' target="_blank" rel="noopener"' : '';
      return `<a href="${url.startsWith('/') ? siteAddress(url, root) : url}"${external}>${label}</a>`;
    })
    .replaceAll(LITERAL_STAR, '*');
  const startsBlock = line => /^(#{1,3}\s|>|[-*]\s|\d+\.\s|!\[|-{3,}\s*$|\*{3,}\s*$)/.test(line);
  const lines = source.split('\n'), html = [], toc = [];
  for (let i = 0; i < lines.length;) {
    const line = lines[i];
    const heading = line.match(/^(#{1,3})\s+(.+)$/), image = line.match(/^!\[(.*?)\]\((\S+?)\)\s*$/);
    if (!line.trim()) {
      i++;
    } else if (heading) {
      const text = inline(heading[2].trim());
      if (heading[1].length < 3) {
        toc.push({ id: `enotita-${toc.length + 1}`, text });
        html.push(`<h2 id="${toc[toc.length - 1].id}">${text}</h2>`);
      } else {
        html.push(`<h3>${text}</h3>`);
      }
      i++;
    } else if (/^(-{3,}|\*{3,})\s*$/.test(line)) {
      html.push('<hr>');
      i++;
    } else if (image) {
      if (!SITE_ADDRESS.test(image[2])) throw new Error(`The image "${image[2]}" must be a file on this site, with an address starting with /.`);
      const src = root + image[2].slice(1);
      html.push(`<figure><img src="${esc(src)}" alt="${esc(image[1])}" loading="lazy" decoding="async">${image[1] ? `<figcaption>${esc(image[1])}</figcaption>` : ''}</figure>`);
      i++;
    } else if (line.startsWith('>')) {
      const quote = [];
      while (i < lines.length && lines[i].startsWith('>')) quote.push(lines[i++].replace(/^>\s?/, ''));
      html.push(`<blockquote><p>${inline(quote.join(' '))}</p></blockquote>`);
    } else if (/^([-*]|\d+\.)\s+/.test(line)) {
      const ordered = /^\d/.test(line), marker = ordered ? /^\d+\.\s+/ : /^[-*]\s+/, items = [];
      while (i < lines.length && marker.test(lines[i])) items.push(lines[i++].replace(marker, ''));
      const tag = ordered ? 'ol' : 'ul';
      html.push(`<${tag}>${items.map(item => `<li>${inline(item)}</li>`).join('')}</${tag}>`);
    } else {
      const text = [];
      do text.push(lines[i++].trim().replace(/^\\(?=[-#>!\d])/, '')); while (i < lines.length && lines[i].trim() && !startsBlock(lines[i]));
      html.push(`<p>${inline(text.join(' '))}</p>`);
    }
  }
  return { html: html.join('\n'), toc };
}
