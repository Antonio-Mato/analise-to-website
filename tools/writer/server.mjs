// Local API behind the writing page. It only runs inside tools/serve.mjs, on this
// computer: articles are saved to content/blog and the blog is rebuilt.
import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildBlog, coverPreview, knownCategories, readPosts, renderMarkdown } from '../build-blog.mjs';

const MAX_JSON = 2 * 1024 * 1024;
const MAX_IMAGE = 8 * 1024 * 1024;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const IMAGE_PATH = /^assets\/img\/blog\/[\w.-]+$/;

const oneLine = text => String(text ?? '').replace(/\s+/g, ' ').trim();

const send = (res, status, data) => {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
};

const readBody = (req, limit) => new Promise((resolve, reject) => {
  const chunks = [];
  let size = 0;
  req.on('data', chunk => {
    size += chunk.length;
    if (size > limit) {
      reject(new Error('Το αρχείο είναι πολύ μεγάλο.'));
      req.destroy();
    } else {
      chunks.push(chunk);
    }
  });
  req.on('end', () => resolve(Buffer.concat(chunks)));
  req.on('error', reject);
});

// Saving writes files, so only this site in this computer's browser may do it:
// the Host check stops DNS rebinding, the Origin check stops other websites.
function isLocalRequest(req, port) {
  const hosts = [`localhost:${port}`, `127.0.0.1:${port}`];
  if (!hosts.includes(req.headers.host)) return false;
  return req.method === 'GET' || hosts.some(host => req.headers.origin === `http://${host}`);
}

function imageExtension(data) {
  if (data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return 'jpg';
  if (data.toString('latin1', 1, 4) === 'PNG') return 'png';
  if (data.toString('latin1', 0, 4) === 'RIFF' && data.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  return null;
}

const articleFile = article => {
  const details = [
    ['title', oneLine(article.title)],
    ['date', article.date],
    ['updated', article.updated],
    ['category', oneLine(article.category)],
    ['excerpt', oneLine(article.excerpt)],
    ['cover', article.cover],
    ['featured', article.featured ? 'true' : ''],
    ['draft', article.draft ? 'true' : '']
  ].filter(([, value]) => value).map(([key, value]) => `${key}: ${value}`);
  return `---\n${details.join('\n')}\n---\n\n${String(article.body ?? '').trim()}\n`;
};

const summary = (post, root) => ({
  slug: post.slug,
  title: post.title,
  date: post.date,
  updated: post.updated || '',
  category: post.category || '',
  excerpt: post.excerpt || '',
  cover: post.cover || '',
  featured: post.featured,
  draft: post.draft,
  url: `/blog/${post.slug}/`,
  coverHtml: coverPreview(post, root)
});

function listArticles(res, root) {
  const posts = readPosts(root);
  send(res, 200, { articles: posts.map(post => summary(post, root)), categories: knownCategories(posts) });
}

function getArticle(res, root, slug) {
  const post = readPosts(root).find(item => item.slug === slug);
  if (!post) {
    send(res, 404, { error: 'Το άρθρο δεν βρέθηκε.' });
    return;
  }
  send(res, 200, { article: { ...summary(post, root), html: renderMarkdown(post.source, '/').html } });
}

function uniqueSlug(root, slug) {
  const taken = name => existsSync(join(root, 'content', 'blog', `${name}.md`));
  let candidate = slug;
  for (let n = 2; taken(candidate); n++) candidate = `${slug}-${n}`;
  return candidate;
}

function saveArticle(res, root, article) {
  const problem = message => send(res, 422, { error: message });
  if (!oneLine(article.title)) return problem('Γράψτε έναν τίτλο.');
  if (!DATE.test(article.date)) return problem('Επιλέξτε ημερομηνία.');
  if (!SLUG.test(article.slug)) return problem('Η διεύθυνση του άρθρου χρειάζεται λατινικούς χαρακτήρες.');
  if (!article.draft && !(oneLine(article.category) && oneLine(article.excerpt) && oneLine(article.body))) {
    return problem('Το άρθρο χρειάζεται κατηγορία, περίληψη και κείμενο για να δημοσιευτεί.');
  }
  if (article.cover && !IMAGE_PATH.test(article.cover)) return problem('Η φωτογραφία εξωφύλλου δεν είναι έγκυρη.');
  if (!article.isNew && !existsSync(join(root, 'content', 'blog', `${article.slug}.md`))) return problem('Το άρθρο δεν βρέθηκε.');
  const slug = article.isNew ? uniqueSlug(root, article.slug) : article.slug;
  writeFileSync(join(root, 'content', 'blog', `${slug}.md`), articleFile(article));
  buildBlog(root);
  return getArticle(res, root, slug);
}

// Deleting keeps the text: the build skips "_" files, so it can be restored by renaming.
function deleteArticle(res, root, slug) {
  const dir = join(root, 'content', 'blog');
  if (!existsSync(join(dir, `${slug}.md`))) {
    send(res, 404, { error: 'Το άρθρο δεν βρέθηκε.' });
    return;
  }
  renameSync(join(dir, `${slug}.md`), join(dir, `_deleted-${slug}-${Date.now().toString(36)}.md`));
  buildBlog(root);
  send(res, 200, { ok: true });
}

function saveImage(res, root, data, slug) {
  const extension = imageExtension(data);
  if (!extension) {
    send(res, 422, { error: 'Χρησιμοποιήστε εικόνα JPG, PNG ή WebP.' });
    return;
  }
  const dir = join(root, 'assets', 'img', 'blog');
  mkdirSync(dir, { recursive: true });
  const name = `${SLUG.test(slug) ? slug : 'eikona'}-${Date.now().toString(36)}.${extension}`;
  writeFileSync(join(dir, name), data);
  send(res, 200, { path: `assets/img/blog/${name}` });
}

export async function handleApi(req, res, url, root, port) {
  if (!isLocalRequest(req, port)) {
    send(res, 403, { error: 'Forbidden' });
    return;
  }
  try {
    const { pathname, searchParams } = url;
    const slug = pathname.match(/^\/api\/articles\/([a-z0-9-]+)$/)?.[1];
    if (pathname === '/api/articles' && req.method === 'GET') {
      listArticles(res, root);
    } else if (pathname === '/api/articles' && req.method === 'POST') {
      saveArticle(res, root, JSON.parse(await readBody(req, MAX_JSON)));
    } else if (slug && req.method === 'GET') {
      getArticle(res, root, slug);
    } else if (slug && req.method === 'DELETE') {
      deleteArticle(res, root, slug);
    } else if (pathname === '/api/cover' && req.method === 'POST') {
      send(res, 200, { html: coverPreview(JSON.parse(await readBody(req, MAX_JSON)), root) });
    } else if (pathname === '/api/upload' && req.method === 'POST') {
      saveImage(res, root, await readBody(req, MAX_IMAGE), searchParams.get('slug') || '');
    } else {
      send(res, 404, { error: 'Not found' });
    }
  } catch (error) {
    send(res, 500, { error: error.message });
  }
}
