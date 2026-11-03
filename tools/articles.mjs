// The articles live in database/articles.db, a SQLite file kept apart from the site.
// This file is the way in and out of it, and the blog build reads it from here too.
// Uses Node's built-in SQLite, so no packages are needed.
//
//   node tools/articles.mjs list                   every article, newest first
//   node tools/articles.mjs save <file.md>...      adds articles, or replaces those at the same address
//   node tools/articles.mjs show <address> [file]  prints an article, or saves it to a file to edit
//   node tools/articles.mjs remove <address>...    takes articles off the site ("old-*" matches several)
//   node tools/articles.mjs restore <address>...   brings removed articles back
//
// Saving, removing and restoring rebuild the blog. The file format is in
// database/article-template.md; the file name becomes the article's address. An entry with a
// "link" is a post on the firm's LinkedIn page: its card opens the post there, and the site
// makes no page for it.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { renderMarkdown } from './markdown.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const databasePath = base => join(base, 'database', 'articles.db');

function openDatabase(base) {
  mkdirSync(dirname(databasePath(base)), { recursive: true });
  const db = new DatabaseSync(databasePath(base));
  db.exec(`CREATE TABLE IF NOT EXISTS articles (
    slug TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    date TEXT NOT NULL,
    updated TEXT,
    category TEXT,
    excerpt TEXT,
    cover TEXT,
    featured INTEGER NOT NULL DEFAULT 0,
    draft INTEGER NOT NULL DEFAULT 0,
    body TEXT NOT NULL,
    removed TEXT,
    link TEXT
  )`);
  // A database made before LinkedIn posts gets the column now.
  if (!db.prepare('PRAGMA table_info(articles)').all().some(column => column.name === 'link')) db.exec('ALTER TABLE articles ADD COLUMN link TEXT');
  return db;
}

// The published articles in display order, for the blog build.
export function readArticles(base) {
  if (!existsSync(databasePath(base))) throw new Error('database/articles.db was not found.');
  const db = new DatabaseSync(databasePath(base), { readOnly: true });
  const articles = db.prepare('SELECT * FROM articles WHERE draft = 0 AND removed IS NULL ORDER BY featured DESC, date DESC, slug').all();
  db.close();
  return articles;
}

function parseArticle(path, base) {
  const slug = basename(path).replace(/\.md$/, '');
  if (!/^[a-z0-9-]+$/.test(slug)) throw new Error(`${slug}.md: use only Latin lowercase letters, numbers and hyphens in the file name (it becomes the address).`);
  const raw = readFileSync(path, 'utf8').replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  const parts = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!parts) throw new Error(`${slug}.md: the article must start with the --- details block.`);
  const details = Object.fromEntries(parts[1].split('\n').filter(line => line.includes(':')).map(line => {
    const colon = line.indexOf(':');
    return [line.slice(0, colon).trim(), line.slice(colon + 1).trim()];
  }));
  const draft = details.draft === 'true', body = parts[2].trim(), link = details.link || null;
  if (link && !/^https:\/\/www\.linkedin\.com\/posts\/[^\s"<>]+$/.test(link)) throw new Error(`${slug}.md: "link" must be the address of a post on LinkedIn (https://www.linkedin.com/posts/...).`);
  for (const key of draft ? ['title', 'date'] : ['title', 'date', 'category', 'excerpt']) {
    if (!details[key]) throw new Error(`${slug}.md: "${key}" is missing from the details block.`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(details.date)) throw new Error(`${slug}.md: write the date as YYYY-MM-DD.`);
  if (!draft && !body && !link) throw new Error(`${slug}.md: the article has no text.`);
  if (details.cover && !existsSync(join(base, details.cover.replace(/^\//, '')))) throw new Error(`${slug}.md: the cover ${details.cover} was not found.`);
  if (!link) {
    try {
      renderMarkdown(body, ''); // a refused link stops here, before anything is saved
    } catch (error) {
      throw new Error(`${slug}.md: ${error.message}`);
    }
  }
  return {
    slug,
    title: details.title,
    date: details.date,
    updated: details.updated || null,
    category: details.category || null,
    excerpt: details.excerpt || null,
    cover: details.cover || null,
    featured: details.featured === 'true' ? 1 : 0,
    draft: draft ? 1 : 0,
    body,
    link
  };
}

function saveArticles(db, files, base) {
  const articles = files.map(file => parseArticle(file, base)); // all are checked before any is saved
  const save = db.prepare(`INSERT INTO articles (slug, title, date, updated, category, excerpt, cover, featured, draft, body, link)
    VALUES (:slug, :title, :date, :updated, :category, :excerpt, :cover, :featured, :draft, :body, :link)
    ON CONFLICT (slug) DO UPDATE SET title = :title, date = :date, updated = :updated, category = :category,
      excerpt = :excerpt, cover = :cover, featured = :featured, draft = :draft, body = :body, link = :link, removed = NULL`);
  for (const article of articles) save.run(article);
  return articles.map(article => article.slug);
}

function articleText(article) {
  const details = ['title', 'date', 'updated', 'category', 'excerpt', 'cover', 'link'].filter(key => article[key]).map(key => `${key}: ${article[key]}`);
  if (article.featured) details.push('featured: true');
  if (article.draft) details.push('draft: true');
  return `---\n${details.join('\n')}\n---\n\n${article.body}\n`;
}

// Removed articles stay in the database, hidden from the site, until restored.
function setRemoved(db, patterns, removed) {
  const update = db.prepare(`UPDATE articles SET removed = ? WHERE slug GLOB ? AND removed IS ${removed ? '' : 'NOT '}NULL RETURNING slug`);
  const changed = patterns.flatMap(pattern => update.all(removed, pattern).map(article => article.slug));
  if (!changed.length) throw new Error(`No article matches: ${patterns.join(', ')}`);
  return changed;
}

async function run(command, args) {
  const db = openDatabase(ROOT);
  let changed;
  try {
    if (command === 'list') {
      for (const article of db.prepare('SELECT * FROM articles ORDER BY removed IS NOT NULL, date DESC, slug').all()) {
        const status = article.removed ? 'removed' : article.draft ? 'draft' : article.featured ? 'pinned' : article.link ? 'linkedin' : 'published';
        console.log(`${article.date}  ${status.padEnd(9)}  ${article.slug}  ${article.title}`);
      }
      return;
    }
    if (command === 'show' && args[0]) {
      const article = db.prepare('SELECT * FROM articles WHERE slug = ?').get(args[0]);
      if (!article) throw new Error(`No article at the address ${args[0]}.`);
      if (args[1]) writeFileSync(args[1], articleText(article));
      else console.log(articleText(article));
      return;
    }
    if (command === 'save' && args.length) changed = saveArticles(db, args, ROOT);
    else if (command === 'remove' && args.length) changed = setRemoved(db, args, new Date().toISOString().slice(0, 10));
    else if (command === 'restore' && args.length) changed = setRemoved(db, args, null);
    else throw new Error('Use: list, save <file.md>..., show <address> [file], remove <address>... or restore <address>...');
  } finally {
    db.close();
  }
  console.log(`${command}: ${changed.join(', ')}`);
  const { buildBlog } = await import('./build-blog.mjs');
  console.log(`Blog built: ${buildBlog(ROOT)} article(s).`);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const [command, ...args] = process.argv.slice(2);
  run(command, args).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
