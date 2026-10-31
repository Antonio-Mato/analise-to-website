// Writing page: the sheet looks like the finished article, and articles are saved
// as Markdown files in content/blog through the local API (server.mjs).
const $ = id => document.getElementById(id);
const editor = $('editor'), toolbar = $('toolbar'), linker = $('linker'), linkUrl = $('link-url'), dialog = $('ask');
const fields = { title: $('title'), excerpt: $('excerpt'), category: $('category'), date: $('date'), slug: $('slug'), featured: $('featured') };

const MAX_IMAGE = 8 * 1024 * 1024;
const AUTOSAVE_MS = 3000;
const LAUNCH_MS = 2350;
const LATIN = { α: 'a', β: 'v', γ: 'g', δ: 'd', ε: 'e', ζ: 'z', η: 'i', θ: 'th', ι: 'i', κ: 'k', λ: 'l', μ: 'm', ν: 'n', ξ: 'x', ο: 'o', π: 'p', ρ: 'r', σ: 's', ς: 's', τ: 't', υ: 'y', φ: 'f', χ: 'ch', ψ: 'ps', ω: 'o' };

let article = null;   // the saved article on screen, null while it is new
let cover = '';
let categories = [];
let edits = 0;        // counts changes, so a save only clears what it actually sent
let savedEdits = 0;
let busy = false;
let slugEdited = false;
let selection = null; // the editor's last selection, kept while focus is elsewhere
let imageTarget = 'body';
let autosaveTimer, coverTimer, toastTimer;

const isDirty = () => edits !== savedEdits;
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const greekDate = iso => iso ? new Date(`${iso}T00:00:00Z`).toLocaleDateString('el-GR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : '';
const escapeHtml = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/* ---------- Talking to the local server ---------- */

async function api(path, options) {
  let response;
  try {
    response = await fetch(path, options);
  } catch {
    throw new Error('Δεν υπάρχει σύνδεση με τον τοπικό διακομιστή. Ελέγξτε ότι τρέχει το tools/serve.mjs.');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Κάτι πήγε στραβά. Δοκιμάστε ξανά.');
  return data;
}

const postJson = (path, data) => api(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });

/* ---------- Editor to Markdown ---------- */

function wrap(text, mark) {
  const [, before, inner, after] = text.match(/^(\s*)([\s\S]*?)(\s*)$/);
  return inner ? `${before}${mark}${inner}${mark}${after}` : text;
}

const linkTarget = link => link.getAttribute('href').replace(/\s/g, '%20').replace(/\)/g, '%29');

function inlineMarkdown(parent) {
  let out = '';
  for (const node of parent.childNodes) {
    if (node.nodeType === Node.TEXT_NODE) {
      out += node.data.replace(/[\s ]+/g, ' ').replace(/\*/g, '\\*');
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      const tag = node.tagName;
      if (tag === 'BR') out += ' ';
      else if (tag === 'STRONG' || tag === 'B') out += wrap(inlineMarkdown(node), '**');
      else if (tag === 'EM' || tag === 'I') out += wrap(inlineMarkdown(node), '*');
      else if (tag === 'A') out += `[${inlineMarkdown(node).trim()}](${linkTarget(node)})`;
      else if (tag === 'P' || tag === 'DIV') out += ` ${inlineMarkdown(node)} `;
      else if (tag !== 'UL' && tag !== 'OL') out += inlineMarkdown(node);
    }
  }
  return out;
}

const inlineText = node => inlineMarkdown(node).replace(/ +/g, ' ').trim();
const BLOCK = /^(P|DIV|H[1-6]|BLOCKQUOTE|UL|OL|HR|FIGURE)$/;

// A paragraph that happens to start like a list, heading or quote stays a paragraph.
const literal = text => /^(#{1,3}\s|>|-\s|\d+\.\s|!\[|-{3,}$)/.test(text) ? `\\${text}` : text;

function blockMarkdown(node) {
  const text = () => inlineText(node);
  switch (node.tagName) {
    case 'H1': case 'H2': return text() && `## ${text()}`;
    case 'H3': case 'H4': case 'H5': case 'H6': return text() && `### ${text()}`;
    case 'BLOCKQUOTE': return text() && `> ${text()}`;
    case 'HR': return '---';
    case 'UL': case 'OL': {
      const items = [...node.querySelectorAll('li')].map(inlineText).filter(Boolean);
      return items.map((item, i) => `${node.tagName === 'UL' ? '-' : `${i + 1}.`} ${item}`).join('\n');
    }
    case 'FIGURE': {
      const image = node.querySelector('img');
      const caption = (node.querySelector('figcaption')?.textContent || '').replace(/\s+/g, ' ').trim();
      return image ? `![${caption}](${image.getAttribute('src')})` : '';
    }
    default: return literal(text());
  }
}

// Browsers can leave text directly in the editor, or a list inside a paragraph, so
// every kind of content is collected here and nothing written is ever skipped.
function collectBlocks(parent, blocks) {
  let loose = document.createElement('p');
  const flush = () => {
    blocks.push(blockMarkdown(loose));
    loose = document.createElement('p');
  };
  for (const node of parent.childNodes) {
    if (node.nodeType !== Node.ELEMENT_NODE || !BLOCK.test(node.tagName)) {
      loose.append(node.cloneNode(true));
      continue;
    }
    flush();
    if (/^(P|DIV)$/.test(node.tagName) && [...node.children].some(child => BLOCK.test(child.tagName))) collectBlocks(node, blocks);
    else blocks.push(blockMarkdown(node));
  }
  flush();
}

function toMarkdown() {
  const blocks = [];
  collectBlocks(editor, blocks);
  return blocks.filter(Boolean).join('\n\n');
}

/* ---------- Selection ---------- */

function rememberSelection() {
  const current = getSelection();
  if (current.rangeCount && editor.contains(current.anchorNode)) selection = current.getRangeAt(0).cloneRange();
}

function currentBlock() {
  let node = selection?.startContainer;
  if (node === editor) node = editor.childNodes[selection.startOffset] || editor.lastChild;
  if (!node || !editor.contains(node)) return null;
  while (node.parentNode !== editor) node = node.parentNode;
  return node.nodeType === Node.ELEMENT_NODE ? node : null;
}

const blockTag = () => currentBlock()?.tagName;
const inHeading = () => /^H[1-6]$/.test(blockTag() || '');

const elementOf = node => node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement;

function currentLink() {
  const link = elementOf(selection?.startContainer)?.closest('a');
  return link && editor.contains(link) ? link : null;
}

function setCaret(range) {
  const current = getSelection();
  current.removeAllRanges();
  current.addRange(range);
  selection = range.cloneRange();
}

function caretInto(element, atEnd = false) {
  const range = document.createRange();
  range.selectNodeContents(element);
  range.collapse(!atEnd);
  setCaret(range);
}

function restoreSelection() {
  rememberSelection();
  if (selection && editor.contains(document.activeElement)) return;
  editor.focus({ preventScroll: true });
  if (selection && editor.contains(selection.startContainer)) setCaret(selection);
  else caretInto(editor.lastElementChild || editor, true);
}

const inCaption = () => Boolean(elementOf(selection?.startContainer)?.closest('figcaption'));

// Moving nodes loses the caret, so it is put back on the same text afterwards.
function rememberedPosition() {
  rememberSelection();
  return { node: selection?.startContainer, offset: selection?.startOffset };
}

function restorePosition({ node, offset }) {
  if (node && editor.contains(node)) getSelection().collapse(node, offset);
}

const paragraph = () => Object.assign(document.createElement('p'), { innerHTML: '<br>' });

function atBlockEnd(block) {
  const range = selection.cloneRange();
  range.setEndAfter(block);
  return !range.toString();
}

/* ---------- Formatting ---------- */

const exec = (command, value) => document.execCommand(command, false, value);
const toggleBlock = tag => exec('formatBlock', blockTag() === tag.toUpperCase() ? 'p' : tag);

function insertBlock(node) {
  restoreSelection();
  const block = currentBlock();
  if (block && !block.textContent.trim() && !block.querySelector('img')) block.replaceWith(node);
  else if (block) block.after(node);
  else editor.append(node);
  if (!node.nextElementSibling) node.after(paragraph());
  caretInto(node.nextElementSibling);
  changed();
}

// Switching a list off, or emptying the editor, leaves bare text outside any paragraph.
function wrapLooseText() {
  const nodes = [...editor.childNodes], position = rememberedPosition();
  let holder = null;
  for (const node of nodes) {
    if (node.nodeType === Node.ELEMENT_NODE && BLOCK.test(node.tagName)) {
      holder = null;
      continue;
    }
    if (!holder) {
      if (node.nodeType === Node.TEXT_NODE && !node.data.trim()) continue;
      holder = document.createElement('p');
      node.before(holder);
    }
    holder.append(node);
  }
  if (nodes.length !== editor.childNodes.length) restorePosition(position);
}

// Chrome leaves a new list inside the paragraph it started from.
function toggleList(command) {
  exec(command);
  const position = rememberedPosition();
  const holder = elementOf(position.node)?.closest('ul, ol')?.parentElement;
  if (holder?.tagName !== 'P') return;
  holder.replaceWith(...holder.childNodes);
  restorePosition(position);
}

const commands = {
  bold: () => inHeading() || exec('bold'),
  italic: () => exec('italic'),
  h2: () => toggleBlock('h2'),
  h3: () => toggleBlock('h3'),
  quote: () => toggleBlock('blockquote'),
  ul: () => toggleList('insertUnorderedList'),
  ol: () => toggleList('insertOrderedList'),
  hr: () => insertBlock(document.createElement('hr'))
};

function syncToolbar() {
  const tag = blockTag();
  const inEditor = Boolean(tag) && document.activeElement === editor;
  const pressed = {
    h2: tag === 'H2' || tag === 'H1',
    h3: tag === 'H3',
    ul: tag === 'UL',
    ol: tag === 'OL',
    quote: tag === 'BLOCKQUOTE',
    bold: inEditor && !inHeading() && document.queryCommandState('bold'),
    italic: inEditor && document.queryCommandState('italic'),
    link: Boolean(currentLink())
  };
  for (const tool of toolbar.querySelectorAll('[aria-pressed]')) {
    tool.setAttribute('aria-pressed', String(Boolean(pressed[tool.dataset.cmd])));
  }
}

/* ---------- Links ---------- */

function normalizeUrl(value) {
  const url = value.trim();
  if (!url || /^(https?:|mailto:|tel:|\/|#)/i.test(url)) return url;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(url) ? `mailto:${url}` : `https://${url}`;
}

function openLinker() {
  rememberSelection();
  const link = currentLink();
  linker.hidden = false;
  linkUrl.value = link ? link.getAttribute('href') : '';
  $('link-remove').hidden = !link;
  linkUrl.focus();
}

function closeLinker(refocus = true) {
  if (linker.hidden) return;
  linker.hidden = true;
  if (refocus) restoreSelection();
}

function removeLink() {
  const link = currentLink();
  closeLinker();
  if (!link) return;
  const range = document.createRange();
  range.selectNodeContents(link);
  setCaret(range);
  exec('unlink');
}

linker.addEventListener('submit', event => {
  event.preventDefault();
  const url = normalizeUrl(linkUrl.value), link = currentLink();
  if (!url) {
    removeLink();
    return;
  }
  closeLinker();
  if (link) {
    link.setAttribute('href', url);
    changed();
  } else if (getSelection().isCollapsed) {
    exec('insertHTML', `<a href="${escapeHtml(url).replace(/"/g, '&quot;')}">${escapeHtml(url.replace(/^mailto:/, ''))}</a>`);
  } else {
    exec('createLink', url);
  }
});
$('link-remove').addEventListener('click', removeLink);
linkUrl.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeLinker();
});
document.addEventListener('mousedown', event => {
  if (!toolbar.contains(event.target)) closeLinker(false);
});

/* ---------- Images ---------- */

function makeRemovable(figure) {
  const remove = document.createElement('button');
  remove.className = 'figure__remove';
  remove.type = 'button';
  remove.setAttribute('aria-label', 'Αφαίρεση εικόνας');
  remove.innerHTML = '<svg class="ico" aria-hidden="true"><use href="#i-x"/></svg>';
  figure.append(remove);
}

function dressFigure(figure) {
  figure.contentEditable = 'false';
  const caption = figure.querySelector('figcaption') || figure.appendChild(document.createElement('figcaption'));
  caption.contentEditable = 'true';
  caption.dataset.placeholder = 'Περιγραφή εικόνας';
  makeRemovable(figure);
  return figure;
}

function newFigure(src) {
  const figure = document.createElement('figure');
  const image = document.createElement('img');
  image.src = src;
  image.alt = '';
  figure.append(image);
  return dressFigure(figure);
}

function pickImage(target) {
  imageTarget = target;
  $('image-file').click();
}

async function useImage(file, target) {
  try {
    if (file.size > MAX_IMAGE) throw new Error('Η εικόνα ξεπερνά τα 8 MB.');
    const { path } = await api(`/api/upload?slug=${encodeURIComponent(fields.slug.value)}`, { method: 'POST', body: file });
    if (target === 'cover') {
      cover = path;
      refreshCover();
      refreshActions();
      changed();
    } else {
      const figure = newFigure(`/${path}`);
      insertBlock(figure);
      figure.querySelector('figcaption').focus();
    }
  } catch (error) {
    toast(error.message);
  }
}

$('image-file').addEventListener('change', event => {
  const [file] = event.target.files;
  event.target.value = '';
  if (file) useImage(file, imageTarget);
});

// A file dropped on the page must not replace it and lose the article.
addEventListener('dragover', event => {
  if (event.dataTransfer.types.includes('Files')) event.preventDefault();
});
addEventListener('drop', event => {
  if (!event.dataTransfer.types.includes('Files')) return;
  event.preventDefault();
  const file = [...event.dataTransfer.files].find(item => item.type.startsWith('image/'));
  if (file) useImage(file, 'body');
});

/* ---------- Editor events ---------- */

toolbar.addEventListener('mousedown', event => {
  if (event.target.closest('.tool')) event.preventDefault();
});
toolbar.addEventListener('click', event => {
  const command = event.target.closest('.tool')?.dataset.cmd;
  if (!command) return;
  if (command === 'link') {
    openLinker();
  } else if (command === 'image') {
    pickImage('body');
  } else {
    closeLinker(false);
    restoreSelection();
    if (!inCaption()) commands[command]();
    syncToolbar();
  }
});

editor.addEventListener('input', event => {
  if (!event.isComposing) wrapLooseText();
  clearError(editor);
  changed();
});
editor.addEventListener('beforeinput', event => {
  if (event.inputType === 'formatBold' && inHeading()) event.preventDefault();
});

editor.addEventListener('keydown', event => {
  rememberSelection();
  if ((event.ctrlKey || event.metaKey) && event.code === 'KeyK') {
    event.preventDefault();
    openLinker();
    return;
  }
  if (event.key !== 'Enter' || event.shiftKey) return;
  const caption = event.target.closest('figcaption');
  if (caption) {
    event.preventDefault();
    const next = caption.closest('figure').nextElementSibling;
    if (next) caretInto(next);
    return;
  }
  // Enter at the end of a quote carries on with normal text.
  const block = currentBlock();
  if (block?.tagName === 'BLOCKQUOTE' && atBlockEnd(block)) {
    event.preventDefault();
    const next = paragraph();
    block.after(next);
    caretInto(next);
    changed();
  }
});

editor.addEventListener('click', event => {
  const remove = event.target.closest('.figure__remove');
  if (!remove) return;
  remove.closest('figure').remove();
  if (!editor.firstElementChild) editor.append(paragraph());
  changed();
});

editor.addEventListener('paste', event => {
  event.preventDefault();
  const image = [...event.clipboardData.files].find(file => file.type.startsWith('image/'));
  if (image) {
    useImage(image, 'body');
    return;
  }
  const lines = event.clipboardData.getData('text/plain').split(/\r\n?|\n/).map(line => line.trim()).filter(Boolean);
  if (event.target.closest('figcaption') || lines.length < 2) exec('insertText', lines.join(' '));
  else exec('insertHTML', lines.map(line => `<p>${escapeHtml(line)}</p>`).join(''));
});

document.addEventListener('selectionchange', () => {
  rememberSelection();
  syncToolbar();
});

/* ---------- Details ---------- */

function slugify(text) {
  const slug = text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/ου/g, 'ou').replace(/αυ/g, 'av').replace(/ευ/g, 'ev')
    .replace(/[α-ω]/g, letter => LATIN[letter] || '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return slug.length > 70 ? slug.slice(0, 70).replace(/-[^-]*$/, '') : slug;
}

function autosize(field) {
  field.style.height = 'auto';
  field.style.height = `${field.scrollHeight}px`;
}

function refreshMeta() {
  $('meta-category').textContent = fields.category.value.trim();
  $('meta-date').textContent = greekDate(fields.date.value);
  $('meta-date').dateTime = fields.date.value;
  for (const chip of $('category-chips').children) {
    chip.setAttribute('aria-pressed', String(chip.textContent === fields.category.value.trim()));
  }
}

function refreshStats() {
  const words = toMarkdown().split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(1, Math.round(words / 200));
  $('meta-read').textContent = words ? `${minutes} ${minutes === 1 ? 'λεπτό' : 'λεπτά'} ανάγνωσης` : '';
  editor.classList.toggle('is-empty', !words);
}

async function refreshCover() {
  try {
    const { html } = await postJson('/api/cover', { category: fields.category.value.trim(), cover });
    $('cover').innerHTML = html;
  } catch {
    // The preview can wait: saving will report a lost connection.
  }
}

function refreshActions() {
  const published = Boolean(article && !article.draft);
  $('save').textContent = published ? 'Μετατροπή σε πρόχειρο' : 'Αποθήκευση πρόχειρου';
  $('publish-label').textContent = published ? 'Ενημέρωση άρθρου' : 'Δημοσίευση';
  $('view').hidden = !published;
  if (published) $('view').href = article.url;
  $('delete').hidden = !article;
  fields.slug.readOnly = Boolean(article);
  $('slug-hint').textContent = article ? 'Δεν αλλάζει μετά την πρώτη αποθήκευση, ώστε να μη σπάνε οι σύνδεσμοι.' : 'Δημιουργείται αυτόματα από τον τίτλο.';
  $('cover-hint').textContent = cover ? 'Με δική σας φωτογραφία.' : 'Αυτόματο εξώφυλλο από την κατηγορία.';
  $('cover-add').textContent = cover ? 'Αλλαγή φωτογραφίας' : 'Προσθήκη φωτογραφίας';
  $('cover-remove').hidden = !cover;
}

function renderChips() {
  $('category-chips').replaceChildren(...categories.map(name => {
    const chip = document.createElement('button');
    chip.className = 'chip';
    chip.type = 'button';
    chip.textContent = name;
    return chip;
  }));
  refreshMeta();
}

$('category-chips').addEventListener('click', event => {
  const chip = event.target.closest('.chip');
  if (!chip) return;
  fields.category.value = chip.textContent;
  fieldChanged(fields.category);
});

function fieldChanged(field) {
  clearError(field);
  refreshMeta();
  if (field === fields.category) {
    clearTimeout(coverTimer);
    coverTimer = setTimeout(refreshCover, 200);
  }
  changed();
}

for (const field of [fields.title, fields.excerpt]) {
  field.addEventListener('input', () => {
    autosize(field);
    if (field === fields.title && !article && !slugEdited) fields.slug.value = slugify(field.value);
    fieldChanged(field);
  });
}
fields.category.addEventListener('input', () => fieldChanged(fields.category));
fields.date.addEventListener('input', () => fieldChanged(fields.date));
fields.featured.addEventListener('change', () => changed());
fields.slug.addEventListener('input', () => {
  slugEdited = true;
  changed();
});
fields.slug.addEventListener('change', () => {
  fields.slug.value = slugify(fields.slug.value);
});

// Enter moves on to the next part of the article, like turning the page.
fields.title.addEventListener('keydown', event => {
  if (event.key !== 'Enter') return;
  event.preventDefault();
  fields.excerpt.focus();
});
fields.excerpt.addEventListener('keydown', event => {
  if (event.key !== 'Enter') return;
  event.preventDefault();
  restoreSelection();
});

$('cover-add').addEventListener('click', () => pickImage('cover'));
$('cover-remove').addEventListener('click', () => {
  cover = '';
  refreshCover();
  refreshActions();
  changed();
});

/* ---------- Status and messages ---------- */

function setStatus(state, text) {
  $('status').dataset.state = state;
  $('status').textContent = text;
}

function toast(message, kind = 'error') {
  const box = $('toast');
  box.textContent = message;
  box.className = `toast toast--${kind}`;
  box.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { box.hidden = true; }, 7000);
}

function ask({ title, text, confirm, danger = false }) {
  $('ask-title').textContent = title;
  $('ask-text').textContent = text;
  $('ask-confirm').textContent = confirm;
  $('ask-confirm').classList.toggle('ask__confirm--danger', danger);
  dialog.returnValue = 'no';
  dialog.showModal();
  return new Promise(resolve => {
    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'yes'), { once: true });
  });
}

$('ask-cancel').addEventListener('click', () => dialog.close('no'));
$('ask-confirm').addEventListener('click', () => dialog.close('yes'));

const canLeave = () => !isDirty() || ask({
  title: 'Μη αποθηκευμένες αλλαγές',
  text: 'Αν συνεχίσετε, οι τελευταίες αλλαγές σας θα χαθούν.',
  confirm: 'Συνέχεια χωρίς αποθήκευση',
  danger: true
});

addEventListener('beforeunload', event => {
  if (isDirty()) event.preventDefault();
});

/* ---------- Validation ---------- */

const errorTargets = { title: 'error-title', excerpt: 'error-excerpt', category: 'error-category', body: 'error-body' };

function clearError(field) {
  const name = field === editor ? 'body' : Object.keys(fields).find(key => fields[key] === field);
  if (!errorTargets[name]) return;
  $(errorTargets[name]).textContent = '';
  field.removeAttribute('aria-invalid');
}

function validate(draft) {
  const problems = [[fields.title, 'title', !fields.title.value.trim(), 'Γράψτε έναν τίτλο.']];
  if (!draft) {
    problems.push(
      [fields.excerpt, 'excerpt', !fields.excerpt.value.trim(), 'Γράψτε μια σύντομη περίληψη.'],
      [editor, 'body', !toMarkdown(), 'Γράψτε το κείμενο του άρθρου.'],
      [fields.category, 'category', !fields.category.value.trim(), 'Επιλέξτε κατηγορία.']
    );
  }
  let first = null;
  for (const [field, name, missing, message] of problems) {
    $(errorTargets[name]).textContent = missing ? message : '';
    if (missing) field.setAttribute('aria-invalid', 'true');
    else field.removeAttribute('aria-invalid');
    first ||= missing ? field : null;
  }
  first?.focus();
  return !first;
}

/* ---------- Saving ---------- */

function collect(draft) {
  if (!fields.slug.value) fields.slug.value = slugify(fields.title.value) || 'arthro';
  const wasPublished = article && !article.draft;
  return {
    slug: fields.slug.value,
    isNew: !article,
    title: fields.title.value,
    date: fields.date.value,
    updated: wasPublished && !draft && today() !== fields.date.value ? today() : article?.updated || '',
    category: fields.category.value,
    excerpt: fields.excerpt.value,
    cover,
    featured: fields.featured.checked,
    draft,
    body: toMarkdown()
  };
}

function scheduleAutosave() {
  clearTimeout(autosaveTimer);
  if (article?.draft) {
    autosaveTimer = setTimeout(() => {
      if (fields.title.value.trim()) persist(true);
    }, AUTOSAVE_MS);
  }
}

function changed() {
  edits++;
  setStatus('dirty', 'Μη αποθηκευμένες αλλαγές');
  refreshStats();
  scheduleAutosave();
}

async function persist(draft) {
  if (busy) return null;
  busy = true;
  clearTimeout(autosaveTimer);
  const sent = edits;
  const buttons = [$('save'), $('publish')];
  buttons.forEach(button => { button.disabled = true; });
  setStatus('saving', 'Αποθήκευση…');
  try {
    const { article: saved } = await postJson('/api/articles', collect(draft));
    article = saved;
    fields.slug.value = saved.slug;
    savedEdits = sent;
    history.replaceState(null, '', `?article=${saved.slug}`);
    refreshActions();
    await refreshShelf().catch(() => {});
    const time = new Date().toLocaleTimeString('el-GR', { hour: '2-digit', minute: '2-digit' });
    if (isDirty()) setStatus('dirty', 'Μη αποθηκευμένες αλλαγές');
    else setStatus('saved', `Αποθηκεύτηκε στις ${time}`);
    return saved;
  } catch (error) {
    setStatus('error', 'Δεν αποθηκεύτηκε');
    toast(error.message);
    return null;
  } finally {
    busy = false;
    buttons.forEach(button => { button.disabled = false; });
    if (isDirty()) scheduleAutosave();
  }
}

// The finished article takes over the page, then the visitor lands on it.
function launch(saved, firstTime) {
  sessionStorage.setItem('writer-ready', saved.slug);
  const go = () => location.assign(saved.url);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    go();
    return;
  }
  const from = $('publish').getBoundingClientRect(), layer = $('launch');
  layer.style.setProperty('--x', `${from.left + from.width / 2}px`);
  layer.style.setProperty('--y', `${from.top + from.height / 2}px`);
  $('launch-title').textContent = firstTime ? 'Το άρθρο είναι έτοιμο' : 'Το άρθρο ενημερώθηκε';
  $('launch-article').textContent = saved.title;
  layer.hidden = false;
  layer.getBoundingClientRect();
  layer.classList.add('is-open');
  layer.addEventListener('click', go, { once: true });
  setTimeout(go, LAUNCH_MS);
}

addEventListener('pageshow', event => {
  if (!event.persisted) return;
  $('launch').hidden = true;
  $('launch').classList.remove('is-open');
});

$('publish').addEventListener('click', async () => {
  if (!validate(false)) return;
  const firstTime = !article || article.draft;
  const saved = await persist(false);
  if (saved) launch(saved, firstTime);
});

$('save').addEventListener('click', async () => {
  const published = article && !article.draft;
  if (published && !await ask({
    title: 'Μετατροπή σε πρόχειρο',
    text: 'Το άρθρο θα αφαιρεθεί από τις σελίδες του blog μέχρι να το δημοσιεύσετε ξανά.',
    confirm: 'Μετατροπή σε πρόχειρο'
  })) return;
  if (validate(true)) persist(true);
});

addEventListener('keydown', event => {
  if (!(event.ctrlKey || event.metaKey) || event.code !== 'KeyS') return;
  event.preventDefault();
  const draft = !article || article.draft;
  if (validate(draft)) persist(draft);
});

$('delete').addEventListener('click', async () => {
  if (!await ask({
    title: 'Διαγραφή άρθρου',
    text: `Το άρθρο «${fields.title.value}» θα αφαιρεθεί από το blog.`,
    confirm: 'Διαγραφή',
    danger: true
  })) return;
  try {
    await api(`/api/articles/${article.slug}`, { method: 'DELETE' });
    fill(null);
    await refreshShelf();
    toast('Το άρθρο διαγράφηκε.', 'info');
  } catch (error) {
    toast(error.message);
  }
});

/* ---------- Shelf ---------- */

function shelfItem(item) {
  const button = document.createElement('button');
  button.className = 'shelf__item';
  button.type = 'button';
  button.dataset.slug = item.slug;
  button.innerHTML = `<span class="shelf__thumb" aria-hidden="true">${item.coverHtml}</span><span class="shelf__text"><span class="shelf__title"></span><span class="shelf__date"></span></span>`;
  button.querySelector('.shelf__title').textContent = item.title;
  button.querySelector('.shelf__date').textContent = greekDate(item.date);
  if (item.slug === article?.slug) button.setAttribute('aria-current', 'true');
  return button;
}

function shelfGroup(heading, items) {
  const group = document.createElement('section');
  group.className = 'shelf__group';
  const title = document.createElement('h2');
  title.className = 'shelf__heading';
  title.textContent = `${heading} (${items.length})`;
  group.append(title, ...items.map(shelfItem));
  return group;
}

async function refreshShelf() {
  const { articles, categories: names } = await api('/api/articles');
  categories = names;
  renderChips();
  const drafts = articles.filter(item => item.draft), published = articles.filter(item => !item.draft);
  $('shelf-list').replaceChildren(
    ...(drafts.length ? [shelfGroup('Πρόχειρα', drafts)] : []),
    ...(published.length ? [shelfGroup('Δημοσιευμένα', published)] : [])
  );
}

function markShelf() {
  for (const item of document.querySelectorAll('.shelf__item')) {
    if (item.dataset.slug === article?.slug) item.setAttribute('aria-current', 'true');
    else item.removeAttribute('aria-current');
  }
}

$('shelf-list').addEventListener('click', async event => {
  const slug = event.target.closest('.shelf__item')?.dataset.slug;
  if (slug && slug !== article?.slug && await canLeave()) openArticle(slug);
});

$('new').addEventListener('click', async () => {
  if (await canLeave()) {
    fill(null);
    fields.title.focus();
  }
});

/* ---------- Opening an article ---------- */

function fill(data) {
  clearTimeout(autosaveTimer);
  article = data;
  cover = data?.cover || '';
  slugEdited = false;
  selection = null;
  edits = savedEdits = 0;
  fields.title.value = data?.title || '';
  fields.excerpt.value = data?.excerpt || '';
  fields.category.value = data?.category || '';
  fields.date.value = data?.date || today();
  fields.slug.value = data?.slug || '';
  fields.featured.checked = Boolean(data?.featured);
  editor.innerHTML = data?.html || '<p><br></p>';
  editor.querySelectorAll('figure').forEach(dressFigure);
  if (editor.lastElementChild.matches('figure, hr')) editor.append(paragraph());
  Object.values(errorTargets).forEach(id => { $(id).textContent = ''; });
  document.querySelectorAll('[aria-invalid]').forEach(field => field.removeAttribute('aria-invalid'));
  autosize(fields.title);
  autosize(fields.excerpt);
  setStatus('saved', data ? (data.draft ? 'Πρόχειρο' : 'Δημοσιευμένο') : 'Νέο άρθρο');
  history.replaceState(null, '', data ? `?article=${data.slug}` : location.pathname);
  refreshMeta();
  refreshStats();
  refreshCover();
  refreshActions();
  markShelf();
  syncToolbar();
}

async function openArticle(slug) {
  try {
    const { article: data } = await api(`/api/articles/${encodeURIComponent(slug)}`);
    fill(data);
  } catch (error) {
    fill(null);
    toast(error.message);
  }
}

async function start() {
  document.execCommand('defaultParagraphSeparator', false, 'p');
  document.execCommand('styleWithCSS', false, false);
  const slug = new URLSearchParams(location.search).get('article');
  fill(null);
  try {
    await refreshShelf();
  } catch (error) {
    toast(error.message);
  }
  if (slug) await openArticle(slug);
  addEventListener('resize', () => {
    autosize(fields.title);
    autosize(fields.excerpt);
  });
  document.fonts?.ready.then(() => {
    autosize(fields.title);
    autosize(fields.excerpt);
  });
}

start();
