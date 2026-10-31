# ΑΜ Ανάλυσέ το — website

A responsive website with a blog for the accounting and tax firm **ΑΜ Ανάλυσέ το ΙΚΕ** (analiseto.gr). It is plain HTML, CSS and JavaScript, with no framework or third-party script. A small script with no dependencies generates the blog pages. The homepage is about 45 KB gzipped, plus the web font.

```
index.html               Page content, Greek metadata, structured data, intro guard
assets/css/styles.css     Design tokens, layout, animation
assets/js/logo-intro.js   Opening animation component (adapted, see below)
assets/js/main.js         Menu, scroll effects, contact form
assets/img/logo.svg       HD vector logo (header and footer; same paths as the intro)
assets/img/logo.png       Original 404×108 logo, kept for the structured data
assets/img/favicon.svg    √ mark from the logo
contact.php               Optional mail handler for the contact form
content/blog/             The articles, one Markdown file each (edit these)
blog/                     Generated article pages (do not edit)
robots.txt, sitemap.xml   sitemap.xml is generated with the blog
tools/build-blog.mjs      Builds the blog from content/blog
tools/serve.mjs           Local preview server and writing page (development only)
tools/writer/             The writing page at /write/ (never uploaded)
```

## Preview locally

Requires Node.js 18 or later; no packages are installed.

```bash
node tools/serve.mjs
```

Then open http://localhost:4173. The writing page is at http://localhost:4173/write/. While the server runs, saving an article rebuilds the blog, so a browser refresh shows the change.

The server answers contact form submissions with an error, so in preview the form correctly reports that the message was not sent. It listens on this computer only, because the writing page can change files.

## Deploy

Upload `index.html`, `assets/`, `blog/`, `contact.php`, `robots.txt` and `sitemap.xml` to the web root. Do not upload `content/`, `tools/`, `.claude/` or this README. Back up the current WordPress site before replacing it, and serve the site over HTTPS.

## Writing articles

Each article is one Markdown text file in `content/blog/`. The build turns these into real pages in `blog/`, fills the «Άρθρα» section on the homepage with the latest four, and updates `sitemap.xml`. You can write them in the browser or by hand.

### On the writing page

Run `node tools/serve.mjs` and open http://localhost:4173/write/. Every preview page also has a floating shortcut: «Γράψτε άρθρο», or «Επεξεργασία άρθρου» on an article. Neither the page nor the shortcut is part of the published site.

The sheet looks like the finished article, with the same cover, headings, lists and quotes. The left column lists your drafts and published articles, and the right column holds the category, date, address and cover.

- **Saving.** «Αποθήκευση πρόχειρου» or Ctrl+S saves a draft. After that, drafts save themselves a few seconds after you stop typing. A published article changes only when you press «Ενημέρωση άρθρου».
- **Publishing.** «Δημοσίευση» checks that the title, summary, text and category are filled in, builds the page, and takes you to the finished article.
- **Going live.** Publishing updates the files on this computer. To put the article online, upload `blog/`, `index.html`, `sitemap.xml` and, if you added photos, `assets/img/blog/`.
- **Address.** It is created from the title in Latin letters, and stays fixed after the first save so links keep working.
- **Images.** JPG, PNG or WebP up to 8 MB, by the toolbar button, by dragging onto the page, or by pasting. They are saved in `assets/img/blog/` at their full size, so shrink large photos first. Removing an image from an article leaves its file in that folder.
- **Pasting text.** Paragraphs are kept, but formatting from Word or a web page is not, so the article always matches the site.
- **Deleting.** The article leaves the blog, but its text stays in `content/blog/` as `_deleted-<address>-<code>.md`. Rename the file back to `<address>.md` to restore it.

### By hand

1. Copy `content/blog/_template.md` and rename the copy. The file name becomes the address, so use Latin lowercase letters, numbers and hyphens: `nees-ypochreoseis.md` becomes `/blog/nees-ypochreoseis/`.
2. Fill in the details at the top of the file and write the article below them.
3. Build the blog. If `node tools/serve.mjs` is running, this happens by itself when you save; otherwise run the command below.
4. Upload `blog/`, `index.html` and `sitemap.xml`.

```bash
node tools/build-blog.mjs
```

The details block at the top of an article:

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

In the text you can use `## Heading`, `### Subheading`, `**bold**`, `*italic*`, `***both***`, `[a link](https://example.gr)`, `- lists`, `1. numbered lists`, `> a highlighted quote`, `---` for a divider and `![description](/assets/img/blog/photo.jpg)` for an image. Links within the site start with `/`, as in `/#epikoinonia`.

If an article has a problem, the build says which file and what to fix, and the existing pages stay as they were.

Edit the article files, never `blog/` or the block between the `blog:latest` comments in `index.html`: those are overwritten on every build. The header, footer, fonts, icons and cover art come from `index.html` at build time, so run the build once after changing them. Cover colours per category, and the headings of the blog pages, are in `tools/build-blog.mjs`.

### Opening an article

In browsers that support cross-document view transitions (Chromium-based browsers and recent Safari), the clicked card's cover grows into the article's banner. Other browsers, and visitors who prefer reduced motion, simply get the page.

## Contact form

The form validates in the browser and posts to `contact.php`. It shows success only when the server answers `{"ok": true}`. On any other answer it says the message was not sent and offers the phone number and email instead.

`contact.php` needs PHP 7.4+ and a working `mail()` on the host. The current site runs WordPress, so PHP is likely available. Before going live:

1. Set `FROM_ADDRESS` in `contact.php` to a real mailbox on analiseto.gr, so SPF/DKIM checks pass. Messages go to `RECIPIENT`, which is info@analiseto.gr.
2. Send a test message from the live site and confirm it arrives. PHP was not installed on the machine used to build this site, so the handler has not been run yet.
3. If `mail()` delivery is unreliable on the host, switch `send_message()` to SMTP, for example with PHPMailer.

To use a form service such as Formspree instead, change the form's `action` attribute to the service's endpoint. The service must return JSON with `"ok": true` when the request has `Accept: application/json`, or you will need to adjust the check in `main.js`.

The form has a hidden honeypot field against basic spam. Add rate limiting or a CAPTCHA if spam becomes a problem.

## Opening animation

`<logo-intro dock="#brand-logo" speed="1.7">` plays the original root-drawing reveal on the homepage, on every direct visit and refresh. `speed` multiplies the whole sequence, so at 1.7 the original 3.2 s reveal and hold takes about 1.9 s, and the intro takes about 2.6 s through to the header. Set `speed="1"` for the original timing. It doesn't play on blog pages, or when arriving at the homepage from a link within the site or with the browser's back button, so moving between pages isn't interrupted. Its exit has been changed: instead of fading out, the finished logo flies on a gentle arc into the header logo, measured from the rendered page at that moment, while the white backdrop clears. On landing, the header's identical `logo.svg` takes over beneath it and the overlay fades out in a fraction of a second, so the logo is never seen twice. The navigation and hero then enter in sequence.

**HD artwork.** The component originally cut each letter out of the embedded 404×108 PNG with rectangles. That PNG was soft when enlarged, and the ε's rectangle picked up a sliver of the dark edge under the √ bar, which flickered in with the ε. The artwork is now vector: every glyph was traced from the PNG's alpha channel into its own path. The tiny tagline was redrawn as monoline capitals on the measured letter positions. Colours are the logo's flat teal (#00939D) and black. Each piece of the animation is now exactly one glyph, so nothing can leak between letters. `assets/img/logo.svg` uses the same paths and 404×108 coordinates. If the designer has the original vector logo, replace the paths in both files, keeping that coordinate system.

- **Skip:** the Skip button (labelled «Παράλειψη»), Escape, or tabbing into the page all show the finished page at once.
- **Reduced motion:** the site appears directly, with no opening, floating or scroll animation.
- **Once per session instead:** add the `once` attribute to `<logo-intro>` and add a `sessionStorage` check (key `analyse-to-intro`) to the `<head>` script.
- **Failure safety:** a script in `<head>` decides before first paint whether the intro will play, and only then hides the header logo and hero. If the component fails to load, or the sequence stalls for 12 s (for example in a background tab), the page is revealed. Without JavaScript nothing is hidden, and the mobile menu button links to the footer navigation instead.

Component additions: the `dock`, `speed`, `skip-label` and `skip-aria-label` attributes, and the `intro-dock` and `intro-docked` events. `intro-complete` now reports `{ skipped, docked }`. Without `dock`, the component behaves as before.

## Version history

The whole project is kept in the private GitHub repository [analise-to-website](https://github.com/Antonio-Mato/analise-to-website), so any saved version can be brought back. GitHub only keeps the history: the live site still comes from the upload described under Deploy.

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

Commissioner (variable, Greek and Latin) loads from Google Fonts. For GDPR, consider self-hosting it: download the WOFF2 files (for example via google-webfonts-helper), put them in `assets/fonts/`, replace the Google Fonts `<link>` tags with `@font-face` rules, and remove the two `preconnect` links.

## Content

All copy is rewritten from the current analiseto.gr pages (Η Εταιρία, Υπηρεσίες, Καριέρα, Επικοινωνία) and the home page description. No credentials, testimonials, client logos, statistics or prices were added. The services are grouped into three stages (start-up, day-to-day operation, analysis and growth) for presentation only. The two commitments in the original list (support and flexibility; confidentiality) appear under «Οι αρχές μας».

### Not available on the current site: please confirm or supply

- **The four sample articles.** They were written for this site, not taken from the firm, to show the blog with real content. They contain general guidance only, with no rates, deadlines or legal specifics. Have the accountant review or replace them before launch, and set their real dates.
- **Opening hours.** None are published, so none are shown.
- **ΓΕΜΗ number and ΑΦΜ.** Companies are generally expected to show their ΓΕΜΗ number on their website. Add both to the footer once confirmed.
- **Privacy policy.** The contact form collects personal data. Add a privacy notice and link to it from the consent checkbox.
- **Careers submissions.** The current site has a CV upload form. This site links to an email to info@analiseto.gr instead, because file uploads need a backend.
- **Social sharing image (`og:image`) and social media profiles.** None were found. Add a 1200×630 image and the profile links if they exist.
- **Map.** The address links to Google Maps directions. No map is embedded, which avoids third-party cookies.
- **Wording to double-check:** «ΚΕΦΟΔΕ» is kept as written on the current site. The phone number is shown as 210 481 0111 (the current site shows 210-4810111).
- **Logo.** Only a 404×108 PNG was available, so the vector logo is a careful trace of it. The original vector files from the designer, if they exist, would be the definitive version.

## Credits

Interface icons are based on Feather Icons (MIT licence). The landmark, stamp and building icons were drawn to match them. The hero illustration is original inline SVG.
