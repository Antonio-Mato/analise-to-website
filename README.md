# ΑΜ Ανάλυσέ το — website

A responsive website with a blog for the accounting and tax firm **ΑΜ Ανάλυσέ το ΙΚΕ** (analiseto.gr). It is plain HTML, CSS and JavaScript, with no framework and no packages. A small script with no dependencies generates the blog pages. The only outside script is Cloudflare Turnstile, which loads when someone starts on the contact form. The homepage is about 45 KB gzipped, plus the web font.

```
index.html               The main page: content, Greek metadata, structured data
404.html                  Shown for unknown addresses (generated)
assets/css/site.css       Every page: design tokens, header, footer, reveals
assets/css/cards.css      Article cards and covers
assets/css/home.css       Main page sections
assets/css/blog.css       Article list
assets/css/article.css    The format of every article
assets/js/intro-guard.js  Main page: decides before first paint if the intro plays
assets/js/head.js         Blog pages: runs before first paint
assets/js/logo-intro.js   Opening animation component (adapted, see below)
assets/js/site.js         Every page: helpers, menu, reveals on scroll
assets/js/cards.js        Article cards
assets/js/home.js         Main page: hero, steps, service links
assets/js/contact.js      Contact form
assets/js/blog.js         Article list: search, filters
assets/js/article.js      Every article: the ArticleReader class
assets/fonts/             Commissioner and its licence
assets/img/art/           Illustrations used in the hero and on the covers
assets/img/logo.svg       HD vector logo (header and footer; same paths as the intro)
assets/img/logo.png       Original 404×108 logo, kept for the structured data
assets/img/favicon.svg    √ mark from the logo
assets/img/careers-interview.svg  Illustration in the careers section
worker/contact.js         The contact form's server side, on Cloudflare Workers
contact.php               Older PHP handler: not used on Cloudflare, never deployed
_headers, _redirects      Security headers and folder addresses for Cloudflare
wrangler.jsonc            Cloudflare settings
database/articles.db      The articles, in their own SQLite database (never deployed)
database/article-template.md  The format of an article file
blog/                     Generated pages, one .html file per article (do not edit)
templates/                The one layout for all articles, cards and blog pages
robots.txt, sitemap.xml   sitemap.xml is generated with the blog
tools/articles.mjs        Adds, changes and removes articles in the database
tools/article-page.mjs    The ArticlePage class: makes every article page
tools/build-blog.mjs      Builds the blog from the database
tools/site-parts.mjs      Parts shared by the generated pages
tools/markdown.mjs        Turns article text into HTML
tools/build-dist.mjs      Builds dist/, the only folder that goes online
tools/serve.mjs           Local preview server (development only)
tests/                    Security and regression tests
docs/                     The security audit and report (private: they list weaknesses)
```

## Preview locally

Requires Node.js 22.13 or later, for its built-in SQLite; no packages are installed.

```bash
node tools/serve.mjs
```

Then open http://localhost:4173. Double-clicking `index.html` in the folder also works: every page and article opens, and only the contact form needs a real server.

The server answers contact form submissions with an error, so in preview the form correctly reports that the message was not sent. It listens on this computer only, answers only requests for `localhost`, serves only the files that would go online, and sends the live site's security headers, so anything they would block shows up here first.

## Tests

```bash
node --test "tests/*.test.mjs"
```

They need no packages and change nothing: builds and servers run on a throwaway copy, and Turnstile and the mail service are stand-ins. Run them after any change to the form, the build or the headers. Publishing runs them too.

## Deploy

The site runs on Cloudflare Workers, on the Free plan. Only `dist/` goes online. `tools/build-dist.mjs` copies the files named in its `PUBLIC` list and nothing else, so `database/`, `tools/`, `docs/` and this README can't be published by accident, and a new file stays private until it is added to that list.

```bash
npx wrangler@4.153.0 deploy
```

That one command runs the tests, rebuilds the blog and `dist/`, and publishes. It stops if a test fails, if a secret is missing, or if `index.html` still has Cloudflare's test key.

First-time setup is in section 4 of `docs/security-report.md`: the Cloudflare and Resend accounts, the two secrets, the DNS move and the dashboard settings. Back up the current WordPress site first, and copy every mail record before changing nameservers, or the firm's email will stop.

Pages stay at their real `.html` addresses, online and when opened from the folder. Keep `html_handling` in `wrangler.jsonc` as `none`, or Cloudflare will redirect every one of those links.

## Articles

The articles live in `database/articles.db`, a SQLite database kept apart from the site's code. Visitors never reach it: the build turns it into real pages in `blog/`, fills the «Άρθρα» section on the homepage with the latest four, and updates `sitemap.xml`. Any SQLite viewer can open the file, such as DB Browser for SQLite.

### Adding an article

Ask Claude in this project, with the text or the topic, and say whether it should go on the site or stay a draft. Claude saves it in the database and rebuilds the blog, so it appears in the preview straight away.

To put new or changed articles online, run the deploy command above. The database itself stays on this computer and in the private GitHub repository.

### The commands

These are what Claude runs, and they work by hand too:

```bash
node tools/articles.mjs list
```

```bash
node tools/articles.mjs save nees-ypochreoseis.md
```

```bash
node tools/articles.mjs show nees-ypochreoseis nees-ypochreoseis.md
```

```bash
node tools/articles.mjs remove nees-ypochreoseis
```

```bash
node tools/articles.mjs restore nees-ypochreoseis
```

- **`list`** shows every article with its date, status and address.
- **`save`** adds an article from a text file, or replaces the one at the same address. Copy `database/article-template.md` to start one. The file name becomes the address, so use Latin lowercase letters, numbers and hyphens: `nees-ypochreoseis.md` becomes `/blog/nees-ypochreoseis.html`. Keep an address once it is published, so links keep working.
- **`show`** writes an article back to a file for editing; `save` then replaces it.
- **`remove`** takes an article off the site but keeps it in the database, and `restore` brings it back. A `*` matches several at once, as in `"old-*"`.

`save`, `remove` and `restore` rebuild the blog. After changing `index.html` or the build script, rebuild it yourself:

```bash
node tools/build-blog.mjs
```

The details block at the top of an article file:

| Detail | Needed | Meaning |
| --- | --- | --- |
| `title` | Yes | The article's title |
| `date` | Yes | Publication date, as `2026-11-05` |
| `category` | Yes | Any text. A new category gets its own cover and filter button automatically |
| `excerpt` | Yes | One or two sentences for the cards and search results |
| `featured: true` | No | Pins the article first, as the large card |
| `draft: true` | No | Keeps the article off the site until you remove this line |
| `cover` | No | A photo instead of the generated cover, as `assets/img/blog/photo.jpg` |
| `updated` | No | The date of a later revision |

In the text you can use `## Heading`, `### Subheading`, `**bold**`, `*italic*`, `***both***`, `[a link](https://example.gr)`, `- lists`, `1. numbered lists`, `> a highlighted quote`, `---` for a divider and `![description](/assets/img/blog/photo.jpg)` for an image. Links within the site start with `/`, as in `/#epikoinonia`. Links may only be `https:`, `http:`, `mailto:`, `tel:`, `#` or `/` addresses, and images must be files on this site. Anything else is refused when the article is saved.

If an article has a problem, `save` says what to fix and changes nothing.

Change the articles in the database, never in `blog/` or the block between the `blog:latest` comments in `index.html`: those are overwritten on every build. The header, footer, fonts, icons and cover art come from `index.html` at build time. Card colours per category are in `tools/site-parts.mjs`, and the wording of the blog pages is in `templates/`.

### How an article looks

All articles share one format: `templates/article.html`, the `ArticlePage` class in `tools/article-page.mjs`, `assets/css/article.css` and the `ArticleReader` class in `assets/js/article.js`. Change those files and every article changes with them.

Each article opens like a magazine: the same dark teal cover, with the title under the √ from the logo. On roomy screens the cover stays in place and the text slides over it on a sheet of paper. The text has a large first letter, numbered sections, quotations under a small √, wide images, and a √ marking the end of the article. A very long title gets a smaller size by itself.

In browsers that support cross-document view transitions (Chromium-based browsers and recent Safari), the clicked card's cover grows into the article's cover while the sheet rises. Other browsers, and visitors who prefer reduced motion, simply get the page.

## Reading articles

The «Άρθρα» pages double as the site's reading room, so there is no second copy of the articles.

- **On `blog/`:** search as you type (accents and capitals don't matter), filter by category, and a «Συνεχίστε την ανάγνωση» row for unfinished articles. Finished ones show «Διαβάστηκε».
- **On each article:** the pill at the bottom right shows progress and the minutes left, and its «Αα» button opens the reading settings: text size, and a focus mode that leaves only the title and the text (Escape closes it). Returning to an unfinished article offers «Συνέχεια από το 42%». The header steps aside while scrolling down, and the end of each article links to the previous and next one.

The chosen text size and progress stay in the visitor's own browser (`localStorage`). Nothing is sent anywhere, and everything still reads normally without JavaScript or stored data. Printing an article, or saving it as a PDF, gives clean pages with only the title and the text.

## Contact form

The form validates in the browser and posts to `/api/contact`, a small Cloudflare Worker (`worker/contact.js`) with no packages. It shows success only when the server answers `{"ok": true}`. On any other answer it says the message was not sent and offers the phone number and email instead.

The Worker checks the sending site and the size of the request, then the hidden trap field, then every field, then Cloudflare Turnstile, and only then asks Resend to deliver the message to info@analiseto.gr. A message is never stored, and the logs keep one outcome word, never what someone wrote.

Turnstile's script loads when someone starts on the form, so other visitors never reach it. Most people never see it; it appears only if it needs a click. It needs JavaScript, so without JavaScript the form says so and offers the phone number and email.

`index.html` carries a Cloudflare test key in `data-sitekey`. Replace it with the real site key before the first deployment. The site key is public. The two secrets, `TURNSTILE_SECRET_KEY` and `RESEND_API_KEY`, are held by Cloudflare and never go in the project: section 4 of `docs/security-report.md` shows how to enter them the first time. To change one later, use `npx wrangler@4.153.0 secret put <NAME>`.

To change mail provider, change `sendMessage` in `worker/contact.js` and the `MAIL_API` setting.

`contact.php` is the earlier PHP handler. It doesn't run on Cloudflare, is never deployed and has never been executed, and it stays only as a reference.

## Opening animation

`<logo-intro dock="#brand-logo" speed="1.7">` plays the original root-drawing reveal on the homepage, on every direct visit and refresh. `speed` multiplies the whole sequence, so at 1.7 the original 3.2 s reveal and hold takes about 1.9 s, and the intro takes about 2.6 s through to the header. Set `speed="1"` for the original timing. It doesn't play on blog pages, or when arriving at the homepage from a link within the site or with the browser's back button, so moving between pages isn't interrupted. Its exit has been changed: instead of fading out, the finished logo flies on a gentle arc into the header logo, measured from the rendered page at that moment, while the white backdrop clears. On landing, the header's identical `logo.svg` takes over beneath it and the overlay fades out in a fraction of a second, so the logo is never seen twice. The navigation and hero then enter in sequence.

**HD artwork.** The component originally cut each letter out of the embedded 404×108 PNG with rectangles. That PNG was soft when enlarged, and the ε's rectangle picked up a sliver of the dark edge under the √ bar, which flickered in with the ε. The artwork is now vector: every glyph was traced from the PNG's alpha channel into its own path. The tiny tagline was redrawn as monoline capitals on the measured letter positions. Colours are the logo's flat teal (#00939D) and black. Each piece of the animation is now exactly one glyph, so nothing can leak between letters. `assets/img/logo.svg` uses the same paths and 404×108 coordinates. If the designer has the original vector logo, replace the paths in both files, keeping that coordinate system.

- **Skip:** the Skip button (labelled «Παράλειψη»), Escape, or tabbing into the page all show the finished page at once.
- **Reduced motion:** the site appears directly, with no opening, floating or scroll animation.
- **Once per session instead:** add the `once` attribute to `<logo-intro>` and add a `sessionStorage` check (key `analyse-to-intro`) to the `<head>` script.
- **Failure safety:** a script in `<head>` decides before first paint whether the intro will play, and only then hides the header logo and hero. If the component fails to load, or the sequence stalls for 12 s (for example in a background tab), the page is revealed. Without JavaScript nothing is hidden, and the mobile menu button links to the footer navigation instead.

Component additions: the `dock`, `speed`, `skip-label` and `skip-aria-label` attributes, and the `intro-dock` and `intro-docked` events. `intro-complete` now reports `{ skipped, docked }`. Without `dock`, the component behaves as before.

## Version history

The whole project is kept in the private GitHub repository [analise-to-website](https://github.com/Antonio-Mato/analise-to-website), so any saved version can be brought back. GitHub only keeps the history: the live site still comes from the command described under Deploy.

The tag `before-services-redesign` marks the site with the earlier left-to-right services layout. To list the saved versions:

```bash
git log --oneline
```

To return every file to a saved version, then save that as the newest version:

```bash
git restore --source before-services-redesign -- .
git commit -am "Go back to the earlier services layout"
git push
```

## Fonts

The whole site uses one font: Commissioner (variable, Greek and Latin), served from `assets/fonts/` under the SIL Open Font License (`assets/fonts/OFL.txt`). No visitor's address goes to a font service. Keep it that way: add no second font, and use only characters Commissioner contains, because a missing one is drawn from a different font. The numbers inside the illustrations in `assets/img/art/` are outlines cut from Commissioner, because an SVG shown as an image can't load a web font.

## Content

All copy is rewritten from the current analiseto.gr pages (Η Εταιρία, Υπηρεσίες, Καριέρα, Επικοινωνία) and the home page description. No credentials, testimonials, client logos, statistics or prices were added. The services are grouped into three stages (start-up, day-to-day operation, analysis and growth) for presentation only. The two commitments in the original list (support and flexibility; confidentiality) appear in the four cards under «Η εταιρεία», whose points all come from the site's own text.

### Not available on the current site: please confirm or supply

- **The four sample articles.** They were written for this site, not taken from the firm, to show the blog with real content. They contain general guidance only, with no rates, deadlines or legal specifics. Have the accountant review or replace them before launch, and set their real dates.
- **Opening hours.** None are published, so none are shown.
- **ΓΕΜΗ number and ΑΦΜ.** Companies are generally expected to show their ΓΕΜΗ number on their website. Add both to the footer once confirmed.
- **Privacy policy.** The contact form collects personal data. Add a privacy notice and link to it from the consent checkbox. It must name Cloudflare and Resend, which handle form messages.
- **Careers submissions.** The current site has a CV upload form. This site links to an email to info@analiseto.gr instead, because file uploads need a backend.
- **Social sharing image (`og:image`) and social media profiles.** None were found. Add a 1200×630 image and the profile links if they exist.
- **Map.** The address links to Google Maps directions. No map is embedded, which avoids third-party cookies.
- **Wording to double-check:** «ΚΕΦΟΔΕ» is kept as written on the current site. The phone number is shown as 210 481 0111 (the current site shows 210-4810111).
- **Logo.** Only a 404×108 PNG was available, so the vector logo is a careful trace of it. The original vector files from the designer, if they exist, would be the definitive version.

## Credits

Interface icons are based on Feather Icons (MIT licence). The landmark, stamp and building icons were drawn to match them. The hero illustration is original inline SVG. The careers illustration is «Interview» from [unDraw](https://undraw.co/license), recoloured to the site's palette; its licence allows free commercial use and changes, with no credit required.
