# ΑΜ Ανάλυσέ το — website

A responsive website with an Ενημέρωση (news and updates) section for the accounting and tax firm **ΑΜ Ανάλυσέ το ΙΚΕ** (analiseto.gr). It is plain HTML, CSS and JavaScript, with no framework and no packages. A small script with no dependencies generates the Ενημέρωση pages. The only outside script is Cloudflare Turnstile, which loads when someone starts on the contact form. As it goes online, the homepage is about 111 KB compressed in 20 requests, fonts included.

```
index.html               The main page: content, Greek metadata, structured data
404.html                  Shown for unknown addresses (generated)
assets/css/site.css       Every page: design tokens, header, footer, reveals
assets/css/cards.css      Article cards and covers
assets/css/home.css       Main page sections
assets/css/blog.css       The Ενημέρωση page
assets/css/article.css    The format of every article
assets/js/intro-guard.js  Main page: decides before first paint if the intro plays
assets/js/head.js         Ενημέρωση and article pages: runs before first paint
assets/js/logo-intro.js   Opening animation component (adapted, see below)
assets/js/site.js         Every page: helpers, menu, reveals on scroll
assets/js/cards.js        Article cards
assets/js/home.js         Main page: services arrows, steps, service links
assets/js/email-draft.js  The email the contact form opens
assets/js/contact.js      Contact form
assets/js/blog.js         The Ενημέρωση page: the row of unfinished articles
assets/js/article.js      Every article: the ArticleReader class
assets/fonts/             Commissioner and its licence
assets/img/art/           Illustrations on the article covers, the hero's small symbols and the HR card's team
assets/img/hero-desk.webp The hero photo (1672×941); hero-desk-tall.webp is its crop for phones
assets/img/logo.svg       HD vector logo (header and footer; same paths as the intro)
assets/img/logo.png       The firm's logo file at 960×252, for the structured data
assets/img/og-image.jpg   The picture shown when the site is shared (1200×630)
assets/img/favicon.svg    √ mark from the logo
assets/img/careers-interview.svg  Illustration in the careers section
worker/contact.js         Sending the form from the site, on Cloudflare Workers: not used by the page now
contact.php               Older PHP handler: not used on Cloudflare, never deployed
_headers, _redirects      Security headers and folder addresses for Cloudflare
llms.txt, llms-full.txt   The site for AI assistants, written by the build (do not edit)
wrangler.jsonc            Cloudflare settings
database/articles.db      The articles, in their own SQLite database (never deployed)
database/article-template.md  The format of an article file
enimerosi/                Generated pages, one .html file per article (do not edit)
templates/                The one layout for all articles, cards and Ενημέρωση pages
robots.txt, sitemap.xml   sitemap.xml is generated with the articles
tools/articles.mjs        Adds, changes and removes articles in the database
tools/article-page.mjs    The ArticlePage class: makes every article page
tools/build-blog.mjs      Builds the Ενημέρωση pages from the database
tools/site-parts.mjs      Parts shared by the generated pages
tools/markdown.mjs        Turns article text into HTML
tools/build-dist.mjs      Builds dist/, the only folder that goes online, and prepares it for speed
tools/serve.mjs           Local preview server (development only)
tests/                    Security and regression tests
docs/                     The security audit and report (private: they list weaknesses)
```

## Preview locally

Requires Node.js 22.13 or later, for its built-in SQLite; no packages are installed.

```bash
node tools/serve.mjs
```

Then open http://localhost:4173. Double-clicking `index.html` in the folder also works: every page and article opens, and the contact form works there too.

It listens on this computer only, answers only requests for `localhost`, serves only the files that would go online, and sends the live site's security headers, so anything they would block shows up here first.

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

That one command runs the tests, rebuilds the articles and `dist/`, and publishes. It stops if a test fails, if the Turnstile secret is missing, or if one of Cloudflare's test keys gets into `index.html`.

First-time setup is in section 4 of `docs/security-report.md`: the Cloudflare and Resend accounts, the two secrets, the DNS move and the dashboard settings. Back up the current WordPress site first, and copy every mail record before changing nameservers, or the firm's email will stop.

Pages stay at their real `.html` addresses, online and when opened from the folder. Keep `html_handling` in `wrangler.jsonc` as `none`, or Cloudflare will redirect every one of those links.

## Speed

The source files stay plain, so every page still opens from the folder. The speed work happens in `tools/build-dist.mjs`, on the copy in `dist/`:

- **One stylesheet and one script per page.** They are combined into `assets/css/page-<fingerprint>.css` and `assets/js/page-<fingerprint>.js`, with comments and indentation removed. The fingerprint comes from the content.
- **A year in the browser's cache.** Every file under `/assets/` is kept for a year (`_headers`), and every address carries a version, so a changed file reaches visitors at once. Pages themselves are never cached for long.
- **Fonts first, where they help.** The Ενημέρωση and article pages announce their two fonts in advance. The homepage doesn't, because the opening animation hides the text at first, and announcing them only delays the script that starts it.
- **The next page ahead of time.** A speculation rule fetches a page as a visitor's pointer rests on its link, in browsers that support it, which is why the content policy allows `'inline-speculation-rules'`. It allows nothing else that is inline.
- **Images below the first screen load when they are near.** Keep `loading="lazy"` on them, and never on an image in the first screen. To hide one until it animates in, use a mask, as the HR card's picture does, not `clip-path`: Chrome never loads a lazy image that a clip hides completely.

Two habits keep the pages fast. Scripts read positions (`scrollY`, `getBoundingClientRect`, `offsetTop`) only from the first frame onwards, through `trackScroll` or `requestAnimationFrame`, because reading one any sooner forces the page's first layout in the middle of the scripts. And the hero photo is announced at the top of `<head>`, one file for phones and one for everything else, so it is ready before the white background lifts. A picture that fills the screen doesn't count as largest paint in Chrome, so that measure still comes from the text finishing its fade.

To measure the real thing, test a build served with compression, as `dist/` is online, and run Lighthouse more than once: one run can differ by several points.

## Search engines

- **Headline.** The homepage's `<h1>` is the phrase people search for, «Λογιστικό & φοροτεχνικό γραφείο». The firm's slogan sits just above it. Μοσχάτο stays in the page title, the description and the address, which is what local searches read.
- **Structured data.** `index.html` describes the firm, the nine services and the questions. The article pages and the Ενημέρωση page get theirs from `tools/article-page.mjs` and `tools/build-blog.mjs`. Add only what the site already says: opening hours, a service area or prices belong there only once the firm confirms them.
- **Questions.** The answers in `index.html` appear twice, in the section and in the structured data, and a test checks that the two match word for word. Change both together.
- **Sitemap.** `sitemap.xml` is written by the build, with the pages search engines may index and the date each last changed. Google uses only those dates, and only while they are accurate, so change `HOME_UPDATED` and `PRIVACY_UPDATED` in `tools/build-blog.mjs` with every visible edit to the homepage or the privacy notice. It is named in `robots.txt`; submit `sitemap.xml` once in Google Search Console and once in Bing Webmaster Tools.
- **AI assistants.** `llms.txt` (a summary with links) and `llms-full.txt` (the whole text in Markdown) follow [llmstxt.org](https://llmstxt.org). `tools/llms.mjs` makes both from `index.html` and the articles on every build, so never edit them. Google says it doesn't use such files; some assistants and agents read them. `robots.txt` welcomes the AI crawlers by name.
- **The old site's addresses.** `_redirects` sends the WordPress pages Google still knows to the matching part of the homepage.
- **Share image.** `assets/img/og-image.jpg` is used on every page. Shared links are remembered by the sites they are posted on, and the build puts a version on its address, so a new picture takes effect there too.

## Articles

The articles live in `database/articles.db`, a SQLite database kept apart from the site's code. Visitors never reach it: the build turns it into real pages in `enimerosi/`, fills the «Ενημέρωση» section on the homepage with the latest four, and updates `sitemap.xml`. Any SQLite viewer can open the file, such as DB Browser for SQLite.

Since 2026-11-03 the «Ενημέρωση» entries are the firm's own posts on [its LinkedIn page](https://www.linkedin.com/company/analiseto/). An entry with a `link` is one of them: its card opens the post on LinkedIn in a new tab, and the site makes no page or sitemap entry for it. Reposts of other organisations' posts and job adverts are left out. The four sample articles from before are hidden with `remove`, not deleted, and their old addresses redirect to `/enimerosi/` (see `_redirects`).

To add a new LinkedIn post, open it on LinkedIn, copy its address (it starts with `https://www.linkedin.com/posts/analiseto_`), and ask Claude to add it with a title, category and one or two sentences for the card. The post's text goes in the file's body, as a record.

### Adding an article

Ask Claude in this project, with the text or the topic, and say whether it should go on the site or stay a draft. Claude saves it in the database and rebuilds the pages, so it appears in the preview straight away.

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
- **`save`** adds an article from a text file, or replaces the one at the same address. Copy `database/article-template.md` to start one. The file name becomes the address, so use Latin lowercase letters, numbers and hyphens: `nees-ypochreoseis.md` becomes `/enimerosi/nees-ypochreoseis.html`. Keep an address once it is published, so links keep working.
- **`show`** writes an article back to a file for editing; `save` then replaces it.
- **`remove`** takes an article off the site but keeps it in the database, and `restore` brings it back. A `*` matches several at once, as in `"old-*"`.

`save`, `remove` and `restore` rebuild the pages. After changing `index.html` or the build script, rebuild them yourself:

```bash
node tools/build-blog.mjs
```

The details block at the top of an article file:

| Detail | Needed | Meaning |
| --- | --- | --- |
| `title` | Yes | The article's title |
| `date` | Yes | Publication date, as `2026-11-05` |
| `category` | Yes | Any text. A new category gets its own cover automatically |
| `excerpt` | Yes | One or two sentences for the cards and search results |
| `featured: true` | No | Pins the article first, as the large card |
| `draft: true` | No | Keeps the article off the site until you remove this line |
| `cover` | No | A photo instead of the generated cover, as `assets/img/blog/photo.jpg` |
| `updated` | No | The date of a later revision |
| `link` | No | The address of the post on LinkedIn. The card opens it there, and the site makes no page for it |

In the text you can use `## Heading`, `### Subheading`, `**bold**`, `*italic*`, `***both***`, `[a link](https://example.gr)`, `- lists`, `1. numbered lists`, `> a highlighted quote`, `---` for a divider and `![description](/assets/img/blog/photo.jpg)` for an image. Links within the site start with `/`, as in `/#epikoinonia`. Links may only be `https:`, `http:`, `mailto:`, `tel:`, `#` or `/` addresses, and images must be files on this site. Anything else is refused when the article is saved.

If an article has a problem, `save` says what to fix and changes nothing.

Change the articles in the database, never in `enimerosi/` or the block between the `blog:latest` comments in `index.html`: those are overwritten on every build. The header, footer, fonts, icons and cover art come from `index.html` at build time. Card colours per category are in `tools/site-parts.mjs`, and the wording of the Ενημέρωση pages is in `templates/`.

### How an article looks

All articles share one format: `templates/article.html`, the `ArticlePage` class in `tools/article-page.mjs`, `assets/css/article.css` and the `ArticleReader` class in `assets/js/article.js`. Change those files and every article changes with them.

Each article is one plain column: the title on a teal band, then the text, with a large first letter and larger quotations beside a gold line. Nothing on the page moves.

## Reading articles

The «Ενημέρωση» pages double as the site's reading room, so there is no second copy of the articles.

- **On `enimerosi/`:** a dated feed with the newest item first, the date of the latest update under the headline, and a «Συνεχίστε την ανάγνωση» row for unfinished articles.
- **On each article:** the text, then a way to reach the firm and links to three other articles.

How far a visitor has read stays in their own browser (`localStorage`). Nothing is sent anywhere, and everything still reads normally without JavaScript or stored data. Printing an article, or saving it as a PDF, gives clean pages with only the title and the text.

## Contact form

The form checks the fields, then opens the visitor's own email app (Outlook, Mail, Gmail on a phone) with a finished email to info@analiseto.gr: a greeting, the message, and the visitor's name, phone and email as the signature. The visitor presses send. The page can't know whether an app opened or whether the email went out, so it never says a message was sent. It says the email is ready, and offers Gmail, Outlook.com, a copy of the email and the phone number for when nothing opened.

`assets/js/email-draft.js` builds the email (its wording is in `letter`) and `assets/js/contact.js` runs the form. Windows hands an email app an address of about 2,000 characters at most, and a Greek letter takes six of them. So on Windows a message of more than about 270 characters is copied, and the email says where to paste it. Elsewhere it goes whole.

Nothing is submitted to the site, so the form has no spam check and loads nothing from another address. Without JavaScript the browser opens the email itself, with the fields listed. The content policy allows `mailto:` as a form address and nothing else.

Until 2026-12-01 a small Cloudflare Worker sent the messages (`worker/contact.js`: Turnstile, then Resend). It is still deployed and tested, but no page uses it. To bring direct sending back, finish steps E and F in section 4 of `docs/security-report.md`, then revert the commit «Open the visitor's email app from the contact form». The Worker's two secrets, `TURNSTILE_SECRET_KEY` and `RESEND_API_KEY`, are held by Cloudflare and never go in the project. Deployment still stops without the Turnstile secret.

`contact.php` is the earlier PHP handler. It doesn't run on Cloudflare, is never deployed and has never been executed, and it stays only as a reference.

## Opening animation

`<logo-intro dock="#brand-logo" speed="2.2">` plays the original root-drawing reveal on the homepage, on every direct visit and refresh. `speed` multiplies the whole sequence, so at 2.2 the 2.7 s reveal takes about 1.2 s, and the logo reaches the header about 0.5 s after that. Set `speed="1"` for the slowest timing; `duration` in `logo-intro.js` sets the length of the reveal. It doesn't play on the Ενημέρωση or article pages, or when arriving at the homepage from a link within the site or with the browser's back button, so moving between pages isn't interrupted. Its exit has been changed: instead of fading out, the finished logo flies on a gentle arc into the header logo, measured from the rendered page at that moment, while the white backdrop clears. On landing, the header's identical `logo.svg` takes over beneath it and the overlay fades out in a fraction of a second, so the logo is never seen twice.

The page doesn't wait for the landing: the photo is already there under the white background, and the navigation, headline and buttons rise as the logo takes off. The small symbols beside the headline follow once the logo has landed.

**HD artwork.** The component originally cut each letter out of the embedded 404×108 PNG with rectangles. That PNG was soft when enlarged, and the ε's rectangle picked up a sliver of the dark edge under the √ bar, which flickered in with the ε. The artwork is now vector: every glyph was traced from the PNG's alpha channel into its own path. The tiny tagline was redrawn as monoline capitals on the measured letter positions. Colours are the logo's flat teal (#00939D) and black. Each piece of the animation is now exactly one glyph, so nothing can leak between letters. `assets/img/logo.svg` uses the same paths and 404×108 coordinates. If the designer has the original vector logo, replace the paths in both files, keeping that coordinate system.

- **Skip:** any tap, click, scroll or key shows the finished page at once, and so do the Skip button (labelled «Παράλειψη») and tabbing into the page.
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

All copy is rewritten from the current analiseto.gr pages (Η Εταιρία, Υπηρεσίες, Καριέρα, Επικοινωνία) and the home page description. No credentials, testimonials, client logos, statistics or prices were added. The services are grouped into three stages (start-up, day-to-day operation, analysis and growth) for presentation only. HR has a card of its own below the stages, at the owner's request: διαχείριση προσωπικού, coaching υπευθύνων και στελεχών, and workshops and webinars. The one sentence under each of those three was written for this site and needs the firm's confirmation. The two commitments in the original list (support and flexibility; confidentiality) appear in the cards under «Η εταιρεία». Since 2026-11-17 there are six of them, in the order and words the firm sent, with the firm's mission under the opening paragraph. The answers under «Συχνές ερωτήσεις» only repeat what the rest of the site already says.

### Not available on the current site: please confirm or supply

- **Messages.** The contact form opens the visitor's email app, so messages arrive at info@analiseto.gr as ordinary email from the visitor. Some people leave at that step, and nothing counts them. Sending from the site itself would need Resend set up for the domain: see «Contact form» above.
- **Ενημέρωση.** It now shows the firm's own LinkedIn posts, so it stays current only as long as the firm keeps posting there and new posts are added by their link. The four sample articles written for this site are hidden in the database.
- **The privacy notice (`aporrito.html`, from `templates/privacy.html`).** Written from what the site actually does: the form that opens the visitor's own email, Cloudflare, the firm's email provider, no analytics, nothing stored but a few settings in the visitor's browser. Have it reviewed before launch, especially how long messages are kept and the transfers outside the EEA, and change `PRIVACY_UPDATED` in `tools/build-blog.mjs` with every edit.
- **Reviews, client names, credentials.** None were found, so none are shown. They are what a visitor weighs most before calling an accountant.
- **Team photo.** The firm will send one later. Until then the slot under the heading of «Η εταιρεία» shows a stand-in, so the layout can be seen on the test address: a free Unsplash photo by Vitaly Gariev, not the firm's people. Before launch, replace `assets/img/team.webp` with the firm's own photo, landscape and at least 1600 pixels wide, with everyone near the middle, because wide screens trim the top and bottom and phones trim the sides. Keep faces clear of the top right corner, where the round «Καλέστε μας» seal sits, and of the bottom edge on the left, where the card «Τα τμήματά μας» sits. Then delete the STAND-IN note above the figure in `index.html`. The styles are in `assets/css/home.css`. `assets/js/home.js` opens the photo with the scroll, from a smaller rounded window to its full size.
- **Google Business Profile.** Searches like «λογιστής Μοσχάτο» show the map results first, and those come from this profile, not from the website. Confirm the firm has one, with the same name, address and phone as here.
- **Pages for each service.** The services share one page. A page per service would help searches for a single service, but only with real detail from the firm, or it would be thin copy.
- **Measuring results.** Nothing counts calls or messages yet, so what converts can't be measured. Cloudflare Web Analytics is free; the content policy must be updated first (see the end of section 4 of `docs/security-report.md`).
- **Opening hours.** Since 2026-11-17 they are shown as the firm wrote them, Δευτέρα – Παρασκευή, 09:00 – 17:00: in the contact section, the footer and the FAQ answer about the offices. The firm said it wasn't sure of them yet. Confirm them before launch, then add them to the structured data as well (`openingHoursSpecification`).
- **ΓΕΜΗ number and ΑΦΜ.** Companies are generally expected to show their ΓΕΜΗ number on their website. Add both to the footer once confirmed.
- **Careers submissions.** The current site has a CV upload form. This site links to an email to info@analiseto.gr instead, because file uploads need a backend.
- **Social media profiles.** None were found. Add the profile links if they exist.
- **Map.** The address links to Google Maps directions. No map is embedded, which avoids third-party cookies.
- **Wording to double-check:** «ΚΕΦΟΔΕ» is kept as written on the current site. The phone number is shown as 210 481 0111 (the current site shows 210-4810111).
- **Logo.** On 2026-11-17 the firm sent a new version, a 1920-pixel PNG. Its line under the wordmark reads «ΛΟΓΙΣΤΙΚΕΣ · ΦΟΡΟΤΕΧΝΙΚΕΣ · ΣΥΜΒΟΥΛΕΥΤΙΚΕΣ ΥΠΗΡΕΣΙΕΣ». The wordmark itself is unchanged, so it remains a careful trace of the first 404×108 PNG.
  - The new line is redrawn from the firm's file as thin strokes, placed on each of its letters. It is in `assets/img/logo.svg` and in the opening animation (`assets/js/logo-intro.js`).
  - `logo.png` is the firm's file, scaled down.
  - `og-image.jpg` shows the new logo.
  - The designer's vector files, if they exist, would still be the definitive version.

## Credits

Interface icons are based on Feather Icons (MIT licence). The landmark, stamp, work card, coaching and presentation icons were drawn to match them, and so was the HR card's picture of a team under the √ of the logo. The hero photo was supplied by the site's owner. The careers illustration is «Interview» from [unDraw](https://undraw.co/license), recoloured to the site's palette; its licence allows free commercial use and changes, with no credit required. The team photo in «Η εταιρεία» is a temporary stand-in by Vitaly Gariev, free to use under the [Unsplash License](https://unsplash.com/license).
