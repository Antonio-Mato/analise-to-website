# Security audit: ΑΜ Ανάλυσέ το website

**Initial audit, Phases 1 to 4.** 31 October 2026.

This is the record of the site as it stood before the fixes. What was fixed, and what remains open, is in [security-report.md](security-report.md).

No site code was changed by this audit. Keep it private: it lists weaknesses, and `docs/` must never be uploaded with the site.

Scope: the working copy in this folder, which is commit `86c9193` plus 51 changed paths not yet committed. Nothing is deployed to Cloudflare yet, and the live analiseto.gr was not contacted.

---

## 1. Summary

**The site has a small attack surface and no Critical findings.** It is static pages plus one 130-line PHP form handler. There is no login, no cookies, no server database and no third-party code package. I found no secrets in the code or the Git history. None of the 15 trick paths sent to the preview server got outside the project folder. I found no way for an outside attacker to run code or read private data through the site's own code. That conclusion comes with limits, because `contact.php` has never been run (see section 4).

**The real risks are about launching, not about a hole in the code.** Three stand out:

1. **The contact form will not work on Cloudflare**, because Cloudflare cannot run PHP. It needs a small replacement.
2. **The form has no protection against flooding.** Anyone can script thousands of emails into info@analiseto.gr.
3. **Nothing stops private working files being published.** A plain deploy of this folder would put the article database and internal notes online.

**The domain also shapes the plan.** Its DNS is at Papaki, and its mail runs through Google. Moving to Cloudflare means copying every mail record exactly. Cloudflare's own Email Routing must not be switched on, because it cannot coexist with those Google records.

### Findings at a glance

Status meanings:

- **Confirmed:** seen in the code or shown by a test.
- **Confirmed gap:** true of the project today, and it causes harm once deployed.
- **Unverified:** I could not check it.

Cloudflare class follows your Phase 3 scale: 1 adequately protected, 2 partly mitigated, 3 entirely yours, 4 not applicable.

| ID | Finding | Severity | Status | Cloudflare class | Needed? | Effort |
|---|---|---|---|---|---|---|
| S1 | Contact form cannot run on Cloudflare | High | Confirmed gap | 3 | Essential | Medium |
| S2 | Contact form has no flood protection | High | Confirmed | 2 | Essential | Medium |
| S3 | Nothing stops private files being published | Medium | Confirmed gap | 3 | Essential | Low |
| S4 | No security headers | Medium | Confirmed gap | 2 | Essential | Low |
| S5 | Google Fonts sends every visitor's IP address to Google | Medium | Confirmed | 3 | Essential | Low |
| S6 | No privacy notice where personal data is collected | Medium | Confirmed | 3 | Essential | Low, needs firm details |
| S7 | No DMARC record, and mail authentication does not line up | Medium | Confirmed, cause unverified | 3 | Essential | Low, needs care |
| S8 | Recent work and the article database exist on one computer | Medium | Confirmed | 3 | Essential | Trivial |
| S9 | Stored value written into HTML unescaped | Low | Confirmed, not reachable from outside | 3 | Essential (S4 needs it) | Trivial |
| S10 | Article link filter blocks only `javascript:` | Low | Confirmed, trusted input only | 3 | Optional | Trivial |
| S11 | Preview server exposes everything and accepts any Host | Low | Confirmed, local only | 3 | Optional | Low |
| S12 | Nothing would report a broken form after launch | Low | Confirmed gap | 2 | Optional | Low |
| S13 | Opening animation's inline style conflicts with a strict policy | Informational | Confirmed | 3 | Essential (S4 needs it) | Low |
| S14 | A form sender's email address is unproven | Informational | By design | 3 | Staff habit | None |
| S15 | Security of the GitHub, Cloudflare and Papaki accounts | Informational | Unverified | 3 | Essential | Trivial |
| S16 | Old WordPress host may stay reachable after the move | Informational | Unverified | 3 | Essential at launch | Low |
| S17 | `contact.php` has never been executed | Informational | Unverified | 4 if replaced | Resolved by S1 | None |

---

## 2. What the site is (Phase 1)

### Stack and hosting

| Area | What is there |
|---|---|
| Front end | Plain HTML, CSS and classic JavaScript. No framework. |
| Generated pages | `blog/` and part of `index.html` are built locally by Node scripts in `tools/`. |
| Backend | One file, `contact.php`. PHP 7.4+ using `mail()`. |
| Local data | `database/articles.db`, SQLite, used only at build time. Not a server database. |
| Packages | None. No `package.json`, lockfile, CI, GitHub Actions, `.env`, `wrangler` config or `_headers`. |
| External resources | Google Fonts only. A Google Maps link is a plain link, not an embed. |
| Authentication | None. No login, sessions, roles, admin page or cookies set by the site. |
| Is it static? | Static except for the one form handler. |
| Hosting today | Not deployed. The live analiseto.gr is a separate WordPress site (`README.md:54`). |

### Every input

| Input | Where | Goes to |
|---|---|---|
| Name, email, phone, subject, message, consent | `index.html:478-535` | `contact.php`, then email to info@analiseto.gr |
| Hidden trap field `website` | `index.html:523-526` | `contact.php:96`, rejected if filled |
| Blog search and filters | `assets/js/blog.js` | Stays in the browser, shown with `textContent` |
| Reading tools (text size, progress) | `assets/js/article.js` | `localStorage` in the visitor's own browser |
| Article text | `tools/articles.mjs save` | Local database, then generated pages. Authors only. |

### How data moves

```text
Visitor's browser
  |  name, email, phone, subject, message  (POST, JSON answer)
  v
contact.php  -- validates, sends one email, stores nothing -->  info@analiseto.gr

Visitor's browser
  |  every page load: IP address, page address, browser details
  v
fonts.googleapis.com / fonts.gstatic.com  (Google)

Visitor's browser
  localStorage: reading progress, text size. Never sent anywhere.

This computer (authors only)
  article .md file --> tools/articles.mjs --> database/articles.db
                   --> tools/build-blog.mjs --> blog/*.html, index.html, sitemap.xml
```

The site's code stores no visitor data on any server. A contact message lives only in the firm's mailbox.

### Public, private and sensitive

| Class | Items |
|---|---|
| Public by design | `index.html`, `blog/`, `assets/`, `robots.txt`, `sitemap.xml` |
| Private, must never be served | `database/`, `tools/`, `templates/`, `docs/`, `.claude/`, `.git/`, `README.md`, `contact.php` once replaced |
| Sensitive today | Nothing in the project. The 8 hidden articles are filler text. |
| Sensitive outside the project | Contact messages in the firm's mailbox, which may contain tax or financial details |

### Protections already in place

- `contact.php` validates every field on the server. The recipient is fixed, the subject comes from an allowlist, line breaks are stripped from header values, and the reply address must pass `FILTER_VALIDATE_EMAIL` (`contact.php:73-76, 100-111`).
- Its output is fixed text or passes through `htmlspecialchars` (`contact.php:56`).
- Success is shown only when the server confirms it (`contact.js:74`). A failure shows the phone and email instead. Tested again in this audit.
- No inline scripts, no inline event handlers, no `eval`, no `document.write`, and no URL parameters read by scripts.
- External links carry `rel="noopener"` (`index.html:470`, `tools/markdown.mjs:19`).
- Article text is escaped before it is formatted (`tools/markdown.mjs:13`), and structured data escapes `<` (`tools/site-parts.mjs:31`).
- Database access uses prepared statements, and article addresses are restricted to `[a-z0-9-]` (`tools/articles.mjs:51`).
- All 14 SVG files are free of scripts, handlers and outside references.
- No packages means no package vulnerabilities.

---

## 3. How it was checked

| Check | What actually ran |
|---|---|
| Code review | Read `contact.php`, `contact.js`, `cards.js`, `head.js`, `serve.mjs`, `markdown.mjs`, `articles.mjs` and the relevant parts of `logo-intro.js`. Pattern-scanned the other scripts, pages and templates. |
| Secrets | 12 families of secret patterns over 53 text files and all 34 blobs in Git history. No hits. 2 commits, 0 stashes, no sensitive file names ever committed. |
| Database | Queried `articles.db` directly: 12 rows, 8 removed, 0 drafts. No emails, phone numbers, 9-digit numbers or raw HTML. |
| Local probes | 33 raw requests to the preview server on `127.0.0.1:4173` only. |
| Policy dry run | The unchanged site served from a throwaway local server with a strict Content Security Policy, walked in headless Chrome. |
| DNS | Public lookups through `1.1.1.1`, `8.8.8.8` and Cloudflare's DNS-over-HTTPS. No request went to the analiseto.gr web server. |
| Platform facts | Read from official Cloudflare and OWASP pages on 31 October 2026 (section 10). |

## 4. What could not be checked

- **`contact.php` has never run.** PHP is not installed here, so everything about it comes from reading the code.
- **Nothing was tested on Cloudflare.** Every Cloudflare statement comes from its documentation. Behaviour on your account may differ.
- **The live site and its server were not contacted**, as you instructed.
- **GitHub, Cloudflare and Papaki account settings are unknown.** I have no access to them and `gh` is not installed.
- **The real mail path is unknown.** DNS shows which servers are allowed, not which ones staff use.
- **The secret scan used my own patterns.** `gitleaks`, `trufflehog` and `semgrep` are not installed, so an unusual key format could be missed. Binary images were not scanned.
- **The policy dry run covered page loads and the form's failure path.** I am not claiming the article reading tools were exercised under it. That belongs in Phase 6.
- **ASVS 5.0 was used as a review guide**, not as a formal requirement-by-requirement verification.

---

## 5. Findings in full (Phase 4)

### S1. The contact form cannot run on Cloudflare

| Field | Detail |
|---|---|
| Severity | **High.** A launch blocker for reliability, not a break-in. |
| Status | Confirmed gap. The platform behaviour comes from documentation and was not tested on Cloudflare. |
| Affected | `index.html:478`, `contact.php:1-129`, `assets/js/contact.js:66`, `README.md:54, 141` |
| Explanation | The form posts to `contact.php`. Cloudflare's static hosting serves files as they are and has no PHP runtime, so the file would never execute. |
| Attack scenario | No attacker needed. From launch day every submission fails. If the file is uploaded, anyone can download it as text, which shows the validation rules but no secrets. |
| Business impact | The site's main enquiry route stops working. Visitors do see an honest failure with the phone and email, so no message is silently lost. |
| Evidence | The preview server, which also has no PHP, returned `/contact.php` as a 5,480-byte download. The form showed `is-error` on a 501 reply. |
| Remediation | Replace it with a small Cloudflare Worker at `/api/contact` that keeps the same fields, checks and `{ok, message}` reply, with no npm packages at runtime. Turnstile and email delivery live in the Worker. Keep `contact.php` out of the deployed files. |
| Behaviour change | Turnstile needs JavaScript. Visitors with it switched off could no longer send the form. They would see the phone and email instead. |
| Cloudflare mitigates? | No. Class 3. |
| Essential? | Essential |
| Complexity | Medium. About 150 lines plus tests. |

### S2. The contact form has no flood protection

| Field | Detail |
|---|---|
| Severity | **High** |
| Status | Confirmed by reading. Not executed. |
| Affected | `contact.php:90-129`, `index.html:523-526` |
| Explanation | The only bot defence is a hidden trap field. There is no rate limit, challenge token or origin check, and no size check before parsing. Every valid POST sends one email. |
| Attack scenario | A script leaves the trap field empty and posts 10,000 messages with varied text. Each becomes an email to info@analiseto.gr. |
| Business impact | Real client mail is buried in the firm's main inbox, a mail quota may run out, and the sending server's reputation may suffer. It is not an open relay: the recipient is fixed, so nobody can use the form to spam others. |
| Evidence | `contact.php:96` is the only anti-bot check. `contact.php:125` sends after validation alone. |
| Remediation | Three layers in the new Worker: Turnstile with server-side `siteverify`, checking `success` and `hostname`; one free WAF rate limiting rule on `/api/contact`; and a request-size cap plus an `Origin` check. Keep the trap field and all validation. |
| Cloudflare mitigates? | Partly. Class 2. Turnstile and the rate rule help only if the Worker actually verifies the token. Cloudflare's docs state: "The client-side widget alone does not protect your forms." |
| Essential? | Essential |
| Complexity | Medium, built together with S1. |

### S3. Nothing stops private files being published

| Field | Detail |
|---|---|
| Severity | **Medium.** The content is harmless today, but this would become serious the first time a real draft is saved. |
| Status | Confirmed gap |
| Affected | Project layout, `README.md:54` |
| Explanation | The rule about what to upload is a sentence in the README. The public files and the private ones share one folder, with no build output folder. Connecting Cloudflare to this repository, or deploying this folder, would publish everything. Cloudflare's docs list no default exclusions for asset uploads. |
| Attack scenario | Someone requests `/database/articles.db`, downloads it and reads every hidden or draft article. `/README.md` shows what is unfinished. |
| Business impact | Today: filler text and internal notes. Later: unreviewed tax articles exposed before the accountant has approved them. |
| Evidence | Preview server returned 200 for `/database/articles.db` (294,926 bytes), `/README.md`, `/tools/serve.mjs`, `/templates/page.html`, `/.claude/launch.json`, `/contact.php`, `/.gitignore` and `/.git/config`. That server is not Cloudflare, but it shows the shape of the risk. |
| Remediation | A build step that copies an explicit allowlist into `dist/`, and deploying only `dist/`. An allowlist fails safe, unlike an ignore list. Add a test that fails if a private path appears in `dist/`. |
| Cloudflare mitigates? | No. Class 3. |
| Essential? | Essential |
| Complexity | Low. About 30 lines. |

### S4. No security headers

| Field | Detail |
|---|---|
| Severity | **Medium.** Nothing exploitable sits behind this today. These headers are what limit the damage from a future mistake. |
| Status | Confirmed gap |
| Affected | No `_headers` file exists. `contact.php:31-32` sets only `nosniff` and `no-store`. |
| Explanation | No page sends a Content Security Policy, HSTS, `X-Content-Type-Options`, `Referrer-Policy` or `Permissions-Policy`. Cloudflare's listed default headers for static files do not include them. |
| Attack scenario | On hostile Wi-Fi, a visitor's first plain HTTP request can be intercepted before HTTPS starts. Another site can frame the page, though with no logged-in actions that gains little. Any future script injection would run unrestricted. |
| Business impact | Weaker defence in depth. No direct loss today. |
| Evidence | The probe found all of these headers absent. The dry run below shows what a strict policy would do. |
| Remediation | A `_headers` file in `dist/` as shown below, HSTS set in the dashboard, and the Worker setting its own headers, because `_headers` does not apply to Worker responses. |
| Cloudflare mitigates? | Partly. Class 2. HTTPS redirect and HSTS are free settings. The rest is yours. |
| Essential? | Essential |
| Complexity | Low. Depends on S5, S9 and S13. |

**Dry-run result, tested on the unchanged site.** A strict policy broke exactly two things, and both are small fixes:

| Blocked | Effect | Fix |
|---|---|---|
| `logo-intro.js:73`, inline `<style>` | The opening animation lost its stylesheet (position fell back to `static`) | S13 |
| `cards.js:12`, `style` attribute | The reading progress bar lost its value | S9 |

Not blocked: scripts, Google Fonts (Commissioner loaded), images, the JSON-LD block, the form's `fetch`, and the article page on load. The form's honest failure message still appeared.

**Proposed headers, once S5 and S9 and S13 are done:**

```text
Content-Security-Policy: default-src 'none'; script-src 'self' https://challenges.cloudflare.com; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'; frame-src https://challenges.cloudflare.com; form-action 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()
```

The Turnstile entries follow Cloudflare's CSP page and are not tested yet. `Permissions-Policy` must also be tested with the widget. Both can be checked in Phase 6 with Cloudflare's test keys.

### S5. Google Fonts sends every visitor's IP address to Google

| Field | Detail |
|---|---|
| Severity | **Medium.** A compliance exposure, not an attack. |
| Status | Confirmed |
| Affected | `index.html:22-24`, `blog/index.html:20-22`, all 4 article pages, `contact.php:52` |
| Explanation | Each page load makes the browser contact Google. Google's FAQ says each request carries the IP address, requested URL, user agent and referer. It also says the API sets no cookies and that this data is not used for ad profiles. |
| Attack scenario | Not an attacker. A visitor or a complaint-letter sender objects to their IP going to Google without consent. In January 2022 a Munich regional court (3 O 17493/20) ordered this stopped and awarded €100, reasoning that the font could be used without contacting Google. That court is German, so the ruling is not binding in Greece, but it applies the same GDPR. This is a technical reading, not legal advice. |
| Business impact | Low in money, higher in reputation for a firm trusted with financial data. It is also the site's only third-party dependency. |
| Evidence | 7 files load `fonts.googleapis.com/css2`. |
| Remediation | Host Commissioner yourself. It is under the SIL Open Font License, so this is allowed. It stays the same font, so the one-font rule holds. Remove the Google links, then drop Google from the policy. The visitor-facing result is identical. |
| Cloudflare mitigates? | No. Class 3. |
| Essential? | Essential. It also simplifies S4. |
| Complexity | Low |

### S6. No privacy notice where personal data is collected

| Field | Detail |
|---|---|
| Severity | **Medium.** A compliance gap. |
| Status | Confirmed |
| Affected | `index.html:518-522`, and the footer has no privacy link |
| Explanation | The form collects name, email, optional phone and free text. The consent box exists but links to nothing. GDPR Article 13 expects people to be told who holds their data, why, who receives it, how long it is kept and what their rights are. |
| Attack scenario | Not an attacker. A complaint to the Hellenic Data Protection Authority, or a client asking what happens to their data. |
| Business impact | Regulatory exposure, and a poor look for an accounting firm. |
| Evidence | A case-insensitive search of `index.html` in Greek and English finds no privacy notice or link. The only mention is one general sentence at `index.html:302`, which promises to protect visitors' data, so the site already makes a promise it does not explain. `README.md:197` flags the notice as open. |
| Remediation | A short Greek privacy page linked beside the consent box and in the footer. It must name Cloudflare and the email provider as processors. I can build the page, but the firm must supply the details and have the text reviewed, because I must not invent them. |
| Cloudflare mitigates? | No. Class 3. |
| Essential? | Essential before launch |
| Complexity | Low technically. Needs the firm's input. |

### S7. No DMARC record, and mail authentication does not line up

| Field | Detail |
|---|---|
| Severity | **Medium** |
| Status | Records confirmed by public DNS. Why they differ is unverified. |
| Affected | DNS for analiseto.gr, not the code |
| Explanation | `_dmarc.analiseto.gr` does not exist on either resolver. Mail mostly arrives at Google, but SPF lists the current host and `_spf.fastmail.gr`, not Google. A DKIM key exists for selector `default`, not for `google`. I checked only those two selectors. |
| Attack scenario | Someone emails the firm's clients a fake tax demand showing `info@analiseto.gr` as the sender. Without DMARC, receiving servers have no instruction from you on what to do with it. |
| Business impact | Accounting clients are good phishing targets. Fraud in the firm's name would damage trust. Separately, if staff send through Google, their mail may be failing SPF today. |
| Evidence | See section 8.4. |
| Remediation | First find out what actually sends mail. Then correct SPF and DKIM. Then publish DMARC at `p=none` with a reporting address, and raise it to `quarantine` once reports look clean. A careless SPF change can stop real email, so this needs your approval and care. |
| Cloudflare mitigates? | No. Class 3. Cloudflare would only host the records. |
| Essential? | Essential, and independent of the website launch. |
| Complexity | Low in effort, but needs care and whoever manages the firm's mail. |

### S8. Recent work and the article database exist on one computer

| Field | Detail |
|---|---|
| Severity | **Medium.** A recovery risk. |
| Status | Confirmed |
| Affected | Whole project |
| Explanation | 51 paths have changed since the last push, including the code split, redesigns and the entire database. `database/articles.db` is in no commit, although `README.md:64` says it is in the private repository. |
| Attack scenario | Not an attacker. A failed disk, a lost laptop or ransomware. |
| Business impact | The work since the last push is lost, and the article database is the only copy of the article text. |
| Evidence | `git status` shows 51 paths. `git ls-files database` returns nothing. Local and remote are both at `86c9193`. |
| Remediation | Commit and push to the private repository. I will do this when you say so. The database holds nothing sensitive, so it is safe in a private repository. |
| Cloudflare mitigates? | No. Class 3. |
| Essential? | Essential |
| Complexity | Trivial |

### S9. Stored value written into HTML unescaped

| Field | Detail |
|---|---|
| Severity | **Low** |
| Status | The unsafe pattern is confirmed. No outside route to exploit it was found. |
| Affected | `assets/js/cards.js:12` |
| Explanation | `state.read` comes from `localStorage` and goes into `insertAdjacentHTML` with no escaping. The other four HTML writes (`blog.js:48`, `cards.js:10`, `contact.js:47`, `logo-intro.js:73`) use only fixed text from the code. |
| Attack scenario | Someone would need to write to this site's `localStorage` first, which requires a script already running on the site or access to the visitor's device. It could then keep that foothold across visits. No URL, form or message reaches this value. |
| Business impact | None on its own. |
| Evidence | `style="--read:${state.read}"`. The dry run shows a strict policy blocks it. |
| Remediation | Create the element in code and set the value with `Number()`. |
| Cloudflare mitigates? | No. Class 3. |
| Essential? | Essential, because S4's strict policy needs it. |
| Complexity | Trivial. Three lines. |

### S10. Article link filter blocks only `javascript:`

| Field | Detail |
|---|---|
| Severity | **Low** |
| Status | Confirmed. Only the firm's own article text reaches it. |
| Affected | `tools/markdown.mjs:18`, `tools/markdown.mjs:43` |
| Explanation | Links are checked against a blocklist of one scheme, so `data:` or `vbscript:` would pass. Image addresses have no scheme check. This runs at build time on trusted text. |
| Attack scenario | An article pasted from an outside source carries a hostile `data:` link or a tracking image, and it reaches the page unnoticed. |
| Business impact | Very low. Current browsers restrict `data:` navigation, and the policy in S4 blocks `javascript:` links and outside images. |
| Evidence | `if (/^javascript:/i.test(url)) return label;`. The database currently holds no such links. |
| Remediation | Allow only `https:`, `http:`, `mailto:`, `tel:`, `/` and `#`, and fail the build on anything else. |
| Cloudflare mitigates? | No. Class 3. |
| Essential? | Optional, but cheap. |
| Complexity | Trivial |

### S11. Preview server exposes everything and accepts any Host

| Field | Detail |
|---|---|
| Severity | **Low.** Local only, and never deployed. |
| Status | Confirmed by test |
| Affected | `tools/serve.mjs:37-72` |
| Explanation | The server listens on `127.0.0.1` only, which is good. But it serves every file in the folder, including `.git/` and `database/`, and does not check the `Host` header. |
| Attack scenario | While the preview runs, a malicious website uses DNS rebinding to make your browser read those files and send them away. |
| Business impact | Low. Those files hold no secrets today. |
| Evidence | Worked: `/.git/config` with `Host: attacker.example` returned 200. `/index.html::$DATA`, a Windows stream name, returned the file. Blocked: all path-escape attempts got 403, 404 or 400, and no CORS header went to a foreign origin. |
| Remediation | Accept only `localhost` and `127.0.0.1` as Host, and serve from `dist/` so private files are out of reach. |
| Cloudflare mitigates? | No. Class 3. |
| Essential? | Optional |
| Complexity | Low. About 5 lines. |

### S12. Nothing would report a broken form after launch

| Field | Detail |
|---|---|
| Severity | **Low** |
| Status | Confirmed gap |
| Affected | Whole deployment |
| Explanation | If email delivery fails, the visitor is told honestly, but nobody at the firm finds out. |
| Attack scenario | Not an attacker. An expired key or a delivery problem silently stops enquiries for weeks. |
| Business impact | Lost enquiries, noticed late. |
| Evidence | The project has no logging or alerting. |
| Remediation | Workers Logs (free: 200,000 events a day, kept 3 days), logging only outcome codes and never the message. Plus one test message a month. |
| Cloudflare mitigates? | Partly. Class 2. It records logs, but acting on them is yours. |
| Essential? | Optional. The monthly test is the part I would keep. |
| Complexity | Low |

### S13. Opening animation's inline style conflicts with a strict policy

| Field | Detail |
|---|---|
| Severity | **Informational.** Not a vulnerability. Its template uses only fixed values from the code, and the skip label is set with `textContent`. |
| Status | Confirmed by the dry run |
| Affected | `assets/js/logo-intro.js:73-74` |
| Explanation | The component writes a `<style>` block into its shadow root. A strict policy blocks that. |
| Attack scenario | None. |
| Business impact | Without a fix, the strict policy would break the intro you approved. Relaxing the policy with `'unsafe-inline'` would weaken S4. |
| Evidence | `style-src-elem` violation at `logo-intro.js:73` in the dry run. |
| Remediation | Move those styles into a constructable stylesheet, keeping the animation unchanged. Verify it both over HTTP and when opened from the folder. |
| Cloudflare mitigates? | No. Class 3. |
| Essential? | Essential for a strict policy |
| Complexity | Low |

### S14. A form sender's email address is unproven

| Field | Detail |
|---|---|
| Severity | **Informational** |
| Status | By design, as with any contact form |
| Affected | `contact.php:82, 125` |
| Explanation | The Reply-To is whatever address the visitor typed. It is correctly formatted, but nothing proves it belongs to them. |
| Attack scenario | Someone types a client's address and asks for that client's documents. |
| Business impact | Could lead staff to disclose client data if they trust the form alone. |
| Evidence | `$email` comes straight from the form. |
| Remediation | A staff habit, not code: confirm identity through a known channel before sending anything sensitive. |
| Cloudflare mitigates? | No. Class 3. |
| Essential? | A recommended habit |
| Complexity | None |

### S15. Security of the GitHub, Cloudflare and Papaki accounts

| Field | Detail |
|---|---|
| Severity | **Informational** here because it is unverified, but important. |
| Status | Unverified |
| Affected | Outside the code |
| Explanation | For a static site, these accounts are the most realistic route to a total compromise. Whoever controls them controls the site, the domain and the mail records. |
| Attack scenario | A phished password for the registrar account lets someone repoint the domain and intercept mail. |
| Business impact | Severe if it happened. |
| Evidence | None available. I have no access. |
| Remediation | Two-factor login on all three, recovery codes stored safely, and a registrar lock on the domain if Papaki offers it. |
| Cloudflare mitigates? | No. Class 3. |
| Essential? | Essential |
| Complexity | Trivial |

### S16. Old WordPress host may stay reachable after the move

| Field | Detail |
|---|---|
| Severity | **Informational.** Nothing was tested. |
| Status | Unverified |
| Affected | `213.158.90.140`, the address `mail.analiseto.gr` also points to |
| Explanation | `README.md:54` says the live site is WordPress. DNS shows the web and mail names share one address. After the move, the mail record must stay and it keeps that address visible. An old WordPress left running there would stop being maintained. |
| Attack scenario | An unpatched WordPress is found at that address and compromised, on the same host as a mail name. |
| Business impact | Unknown until the hosting setup is known. |
| Evidence | Public DNS only. |
| Remediation | Back up WordPress as the README says, then ask the host to take it offline while keeping any mail service running. Confirm with them first what `mail.analiseto.gr` actually does. |
| Cloudflare mitigates? | No. Class 3. |
| Essential? | Essential at launch |
| Complexity | Low. One conversation with the host. |

### S17. `contact.php` has never been executed

| Field | Detail |
|---|---|
| Severity | **Informational** |
| Status | Unverified |
| Affected | `contact.php` |
| Explanation | Everything said about it above comes from reading. Three things can only be settled by running it: whether a NUL byte in the message causes an uncaught PHP 8 error, whether a very long unbroken line in an `8bit` body is rejected by mail servers, and whether `mail()` delivers at all. |
| Attack scenario | At most, a crafted message triggers an error page. |
| Business impact | None if S1 replaces this file. |
| Evidence | PHP is not installed on this machine. |
| Remediation | Resolved by S1. The Worker's tests will cover control characters and long lines. |
| Cloudflare mitigates? | Not applicable if replaced. Class 4. |
| Essential? | Resolved by S1 |
| Complexity | None |

---

## 6. Full checklist (Phase 2)

"Clean" means I looked and found no problem. "N/A" means the feature does not exist here.

### A. Input and injection

| Item | Result | Basis |
|---|---|---|
| Stored XSS | Clean | Article text escaped first. Database holds 0 raw HTML tags. |
| Reflected XSS | Clean | `contact.php` returns fixed text only. |
| DOM XSS, unsafe DOM | S9 | 5 HTML writes reviewed. No URL input reaches them. |
| HTML injection | Clean | As above |
| SQL injection | Clean | Local tool only, prepared statements. Not reachable from the site. |
| NoSQL injection | N/A | None used |
| Command injection | Clean | No `child_process` in `tools/`. `mail()` called without a fifth argument. |
| Template injection | N/A | Templates run at build time on trusted text |
| Mail header injection | Clean by reading | `contact.php:73-82, 87, 103, 108` |
| Validation and output encoding | Present | Must carry over to the Worker (S1) |
| SSRF | N/A | No server fetches a user-supplied address |
| Path traversal | Clean | 15 trick paths, none left the project folder. Slugs restricted. |
| File handling | N/A | No uploads. The careers route is a plain email link. |
| Unsafe redirects | Clean | No redirect logic exists |
| Prototype pollution | Clean | Only shallow copies of parsed JSON (`site.js:40`) |
| Unsafe deserialization | Clean | Only `JSON.parse` in `try/catch`. No `unserialize`. |

### B. Authentication and authorization

Not applicable: login, passwords, sessions, fixation, token handling, IDOR, privilege escalation, credential stuffing and admin endpoints do not exist here. Publishing articles is a local command.

| Item | Result | Basis |
|---|---|---|
| Insecure cookies | N/A | The site sets none |
| Missing authorization on endpoints | N/A | The one endpoint is public by design |
| CSRF | N/A in the usual sense | There is no session to abuse. A third-party page could trigger one message at most, which Turnstile and the `Origin` check in S2 cover. |

### C. APIs and backend

| Item | Result | Basis |
|---|---|---|
| Exposed endpoints | One, by design | `contact.php` |
| Server-side validation | Present | `contact.php:100-111` |
| CORS | Clean | No CORS headers set, which is the safe default |
| Abuse controls | S2 | |
| API key leakage | Clean | No keys exist yet. The Worker's goes in Workers secrets. |
| Information disclosure, error messages | Clean | Fixed Greek messages. A 422 names only the fields. Host error settings unknown (S17). |
| Third-party APIs | None now | Turnstile and an email API arrive with S1 |
| Expensive requests | S2 | One email per valid request |
| Business logic | S14 | |

### D. Frontend

| Item | Result | Basis |
|---|---|---|
| Dangerous JavaScript | Clean | No `eval`, `new Function`, `document.write`, string timers or `postMessage` |
| React, `dangerouslySetInnerHTML` | N/A | No React |
| Third-party scripts | Clean | None. Google Fonts CSS is the only outside file (S5). |
| Exposed credentials | Clean | None found |
| External links | Clean | All have `rel="noopener"` |
| Client-side storage | Clean | Reading progress and text size only, no personal details |
| Clickjacking | S4 | Low value here with no logged-in actions |
| CSP | S4 | |
| Mixed content | Clean | All resources HTTPS. `http://` appears only in XML namespaces. |

### E. HTTP and browser controls

| Control | Appropriate? | How |
|---|---|---|
| HTTPS enforcement | Yes | Always Use HTTPS, free |
| HSTS | Yes, gently | Dashboard, start at 1 month, no `includeSubDomains` or preload until every subdomain is known to serve HTTPS |
| CSP | Yes | `_headers`, tested as far as section S4 says |
| `X-Content-Type-Options` | Yes | `_headers` |
| `Referrer-Policy` | Yes | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | Yes, short | Test with Turnstile first |
| Anti-framing | Yes | `frame-ancestors 'none'` is enough |
| Secure cookie attributes | N/A | The site sets none |
| Cache-Control on sensitive replies | Yes | `no-store` on form replies, as `contact.php:32` does now |

### F. Dependencies and supply chain

Nothing to audit, which is the best result here. No packages, lockfile, install scripts, CI or GitHub Actions, so `npm audit` has nothing to run on. Build tools use Node built-ins only. If Wrangler is used to deploy, it is a development tool and does not ship to visitors.

### G. Secrets and data protection

| Item | Result | Basis |
|---|---|---|
| Hardcoded keys, passwords, tokens | Clean | Scan of tree and history. **No rotation needed.** |
| Secrets in front-end files | Clean | None found |
| Secrets in Git history | Clean | 34 blobs, 2 commits |
| Public env files | Clean | No `.env` files exist |
| Personal data handling | S6 | Sent by email, stored nowhere on the site |
| Excessive collection | Clean | Phone is optional. Nothing extra is collected. |
| Sensitive data in logs | Clean | The site writes no logs. The Worker must not log messages. |
| Storage, database permissions | N/A | No server database |
| Backups | S8 | |
| GDPR technical measures | S5, S6 | Encryption in transit once on Cloudflare |

### H. Infrastructure and deployment

| Item | Result | Basis |
|---|---|---|
| Exposed dev tools | S3, S11 | |
| Source maps, debug output | Clean | No maps, no `console.*` calls |
| Environment configuration | N/A | None exists |
| Unnecessary services | S16 | |
| Caching of private content | Clean | Nothing private is served |
| DNS and HTTPS | S7 | Section 8.4 |
| Exposed backend origin | None after the move | Static hosting has no origin server. See S16. |
| Service-account permissions | N/A | Any API token you create later should be narrowly scoped |
| Deployment safeguards | S3 | |
| Monitoring and recovery | S8, S12 | |

### I. Availability and abuse

| Item | Result | Basis |
|---|---|---|
| Denial of service | Covered after the move | Cloudflare DDoS, all plans |
| Form spam, automated abuse | S2 | |
| Expensive operations | S2 | |
| Resource exhaustion | Limited | Only `/api/contact` would run code. If the Worker's quota ran out, the pages would keep working and only the form would fail. |
| File upload abuse | N/A | No uploads |
| Request-size limits | S2 | Currently only the host's PHP defaults |
| Rate limiting | S2 | |

---

## 7. Standards mapping

### OWASP Top 10:2025

| Category | Result here |
|---|---|
| A01 Broken Access Control | No users or roles. The concern is private files being public: S3, S11. |
| A02 Security Misconfiguration | S3, S4, S11 |
| A03 Software Supply Chain Failures | No packages. Google Fonts is the one outside dependency: S5. |
| A04 Cryptographic Failures | No cryptography in the app. HTTPS comes from Cloudflare, plus HSTS in S4. |
| A05 Injection | No exploitable injection found. Hardening only: S9, S10. |
| A06 Insecure Design | Missing abuse control: S1, S2, S14 |
| A07 Authentication Failures | Not applicable |
| A08 Software or Data Integrity Failures | No auto-updating scripts. Account security decides this: S15. |
| A09 Security Logging and Alerting Failures | S12 |
| A10 Mishandling of Exceptional Conditions | Failures handled honestly (tested). Unverified on PHP: S17. |

### OWASP ASVS 5.0

Used as a review guide (version 5.0.0, May 2025).

- **Relevant:** V1 Encoding and Sanitization, V2 Validation and Business Logic, V3 Web Frontend Security, V4 API and Web Service, V12 Secure Communication, V13 Configuration, V14 Data Protection, V15 Secure Coding and Architecture, V16 Security Logging and Error Handling.
- **Not applicable:** V5 File Handling, V6 Authentication, V7 Session Management, V8 Authorization, V9 Self-contained Tokens, V10 OAuth and OIDC, V11 Cryptography (no app-level crypto), V17 WebRTC.

---

## 8. Cloudflare responsibility (Phase 3)

### 8.1 Verified Free plan facts

| Capability | On Free? | Limits and notes |
|---|---|---|
| DDoS protection | Yes | "Unmetered and unlimited" at layers 3, 4 and 7, all plans |
| WAF managed rules | Free Managed Ruleset only | "Deployed by default on Free plans". The fuller managed and OWASP rulesets are paid. |
| WAF custom rules | 5 rules | No regex. All actions except Log. |
| Rate limiting rules | **1 rule** | Fields: Path, Verified Bot. Counted per IP. 10-second period, 10-second block. |
| Bot Fight Mode | Yes | Skip rules have no effect, may challenge API traffic, injects a script |
| Turnstile | Yes, free | Up to 20 widgets, 10 hostnames each. Tokens last 300 seconds and work once. |
| HTTPS | Yes | Always Use HTTPS, Minimum TLS version and HSTS are all available |
| Workers | Yes | 100,000 requests a day, 10 ms CPU per request |
| Static assets | Yes | "Free and unlimited". 20,000 files, 25 MiB each. |
| `_headers` | Yes | 100 rules, 2,000 characters a line. Not applied to Worker responses. |
| Workers secrets | Yes | Hidden after being set. Never in the config file. `.dev.vars` must not be committed. |
| Workers Logs | Yes | 200,000 events a day, 3 days |
| Email Routing | Yes, **but do not use it here** | Cannot coexist with Google MX records (see 8.4) |
| Email Sending | **Beta** | Arbitrary recipients need Workers Paid. Verified addresses are free, but the docs do not confirm this works without Email Routing. |

**Hosting choice: Workers with static assets, not Pages.** Cloudflare's Pages docs say "Start new projects with Workers." Workers also lets you turn off the public `workers.dev` and Version URLs (`workers_dev = false`, `preview_urls = false`). That matters because rate limiting rules belong to your zone. A `workers.dev` address is outside it, so I expect those rules not to apply there. That last point is my inference from the docs, not a documented statement. The Worker will also check Turnstile's `hostname`.

### 8.2 Classification of every risk

| Risk | Class | Note |
|---|---|---|
| Traffic floods against pages | 1 | Static files, free and unlimited |
| HTTPS and TLS | 1 | Subject to the settings in 8.3 |
| Mass exploit scanners | 1 | Free ruleset, and nothing dynamic to hit |
| S2 form flood | 2 | Works only with server-side verification |
| S4 headers | 2 | HSTS and redirects there, the rest yours |
| S12 monitoring | 2 | Logs there, acting on them yours |
| S1, S3, S5, S6, S7, S8, S9, S10, S11, S13, S14, S15, S16 | 3 | Cloudflare's WAF does not replace any of these |
| S17 | 4 | Once PHP is replaced |
| Login, sessions, roles, IDOR, uploads, runtime SQL | 4 | Features do not exist |
| Origin exposure | 4 after the move | No origin server, subject to S16 |

### 8.3 Settings to make by hand

This is a preview. The exact checklist comes with the final report.

**Required**

- Always Use HTTPS: on. Minimum TLS version: 1.2.
- HSTS: 1 month, no subdomains, no preload.
- Confirm the Free Managed Ruleset shows as deployed.
- One rate limiting rule matching the path `/api/contact`.
- A Turnstile widget for `analiseto.gr` and `www.analiseto.gr`.
- The Turnstile and email keys, entered by you as secrets. I should never see them.
- Email Address Obfuscation: **off**. It is on by default, rewrites visible addresses to `[email protected]` and injects a script. The firm's address is public anyway.
- Two-factor login on the account.

**Leave off**

- Bot Fight Mode. Skip rules have no effect on it, and it may challenge the form's request. Turnstile already guards the only write path, and pages cost nothing to serve.
- Email Routing. It would require deleting the Google MX records.

**Optional**

- DNSSEC. The docs I read do not state plan availability, so check the dashboard. It also needs a DS record added at Papaki.

### 8.4 Domain and email facts that shape the move

From public DNS on 31 October 2026:

| Record | Value | Meaning |
|---|---|---|
| Nameservers | `ns1121.papaki.gr`, `ns2121.papaki.gr` | DNS is at Papaki, not Cloudflare |
| Web | `analiseto.gr` and `www`: `213.158.90.140`, `2a00:1c98:1010:1::83` | Current host |
| `mail.analiseto.gr` | Same addresses | Web and mail names share one host |
| MX | Google at priority 0, 5, 5, 10, 10, plus `mail.analiseto.gr` at 10 | Inbound mail goes mainly to Google |
| SPF | `+a +mx include:_spf.fastmail.gr` plus one IPv6 address, `-all` | Does not list Google's sending servers |
| DKIM | `default._domainkey` exists, `google._domainkey` does not | Only these two selectors checked |
| DMARC | None | S7 |
| CAA | None | Nothing to adjust for certificates |
| DNSSEC | DNSKEY records exist, no DS at the parent | Not effective today. Confirm at Papaki before the move. |

**What this means:**

1. **Moving the nameservers is required.** A Workers Custom Domain needs an active Cloudflare zone, and the full setup is the only option on Free. This is a production infrastructure change, so it needs your explicit approval.
2. **Every record must be copied first, or email stops.** Cloudflare warns that its scan may not find every record. Export the full list from Papaki and compare it line by line. Mail records must stay DNS-only.
3. **Do not enable Email Routing.** Onboarding fails with error 2008 while the Google records exist, and Cloudflare's fix is to delete them, which would cut off the firm's email.

---

## 9. Recommended plan

### Design

```text
Visitor
  v
Cloudflare: DDoS, free WAF rules, one rate limit rule
  |-- pages and files --> static assets from dist/, with _headers
  |-- POST /api/contact --> small Worker
                              |-- Turnstile siteverify (server side)
                              |-- same validation as contact.php
                              '-- email API --> info@analiseto.gr
```

### Decisions I recommend

| Decision | Recommendation | Why |
|---|---|---|
| Hosting | Workers static assets on the Free plan | Cloudflare's guidance, and public preview addresses can be turned off |
| Email delivery | **Resend, free plan** (3,000 a month, 100 a day), sending from a subdomain such as `forms.analiseto.gr` | Cloudflare's own sending cannot be confirmed for this domain on Free. A subdomain leaves the Google mail records alone. |
| Cost | €0 expected | Nothing found justifies a paid plan |
| Font | Self-host Commissioner | Removes the only third party with no visible change |

Resend would be one more company handling contact messages, so the privacy notice must name it. Its exact DNS records were not on the page I read and will be confirmed when the domain is added.

### Order of work

**Phase 5, code only. No accounts or live systems touched:**

1. `dist/` allowlist build and its test (S3).
2. Self-hosted font (S5).
3. `cards.js` and `logo-intro.js` fixes (S9, S13).
4. `_headers` with the strict policy (S4).
5. The Worker with tests, using Cloudflare's published test keys (S1, S2).
6. Link allowlist and preview server fixes (S10, S11).
7. Regression tests, README update, and full re-verification of design, animations and the form.

**Needs you. I will not do these without your approval:**

- Say when to commit and push (S8).
- Create the Cloudflare and Resend accounts and enter the keys.
- Supply the privacy notice details (S6).
- Approve the nameserver move at Papaki (8.4).
- Find out who manages the firm's mail (S7, S16).
- Turn on two-factor login (S15).

### Deliberately not recommended

These would add cost or complexity without reducing a real risk here:

- Login systems, sessions, CSRF tokens or JWTs. There is no login.
- A paid Cloudflare plan or paid WAF rulesets.
- A database or Durable Objects for rate limiting. The Workers rate limit binding is also unnecessary: its docs do not state Free availability and advise against IP keys.
- Custom WAF rules for SQL injection or XSS patterns. There is nothing dynamic to protect.
- Bot Fight Mode, for the reasons in 8.3.
- `X-Frame-Options` (`frame-ancestors` covers it), `X-XSS-Protection`, `Expect-CT`, and COOP, COEP or CORP headers.
- Subresource Integrity. After self-hosting, only Turnstile's own script is left from outside.
- HSTS preload, for now.
- Storing contact messages server-side. That would create a new store of personal data to protect.

---

## 10. Sources

Read on 31 October 2026.

**Cloudflare**

- [WAF managed rules](https://developers.cloudflare.com/waf/managed-rules/), [WAF get started](https://developers.cloudflare.com/waf/get-started/), [custom rules](https://developers.cloudflare.com/waf/custom-rules/), [rate limiting rules](https://developers.cloudflare.com/waf/rate-limiting-rules/)
- [DDoS protection](https://developers.cloudflare.com/ddos-protection/about/), [Bot Fight Mode](https://developers.cloudflare.com/bots/get-started/bot-fight-mode/), [JavaScript Detections](https://developers.cloudflare.com/bots/additional-configurations/javascript-detections/)
- [Turnstile server-side validation](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/), [plans](https://developers.cloudflare.com/turnstile/plans/), [CSP](https://developers.cloudflare.com/turnstile/reference/content-security-policy/), [testing](https://developers.cloudflare.com/turnstile/troubleshooting/testing/)
- [HSTS](https://developers.cloudflare.com/ssl/edge-certificates/additional-options/http-strict-transport-security/), [Always Use HTTPS](https://developers.cloudflare.com/ssl/edge-certificates/additional-options/always-use-https/), [Minimum TLS](https://developers.cloudflare.com/ssl/edge-certificates/additional-options/minimum-tls/)
- [Pages overview](https://developers.cloudflare.com/pages/), [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [static assets billing](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/), [static asset headers](https://developers.cloudflare.com/workers/static-assets/headers/), [assets binding](https://developers.cloudflare.com/workers/static-assets/binding/)
- [workers.dev](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/), [Version URLs](https://developers.cloudflare.com/workers/configuration/previews/), [custom domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/), [secrets](https://developers.cloudflare.com/workers/configuration/secrets/), [Workers Logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/), [rate limit binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)
- [Email Service](https://developers.cloudflare.com/email-service/), [pricing](https://developers.cloudflare.com/email-service/platform/pricing/), [domain configuration](https://developers.cloudflare.com/email-service/configuration/domains/), [routing addresses](https://developers.cloudflare.com/email-service/configuration/email-routing-addresses/), [Google Workspace records](https://developers.cloudflare.com/dns/manage-dns-records/how-to/set-up-google-workspace/)
- [Nameserver setup](https://developers.cloudflare.com/dns/zone-setups/full-setup/setup/), [DNSSEC](https://developers.cloudflare.com/dns/dnssec/), [Email Address Obfuscation](https://developers.cloudflare.com/waf/tools/scrape-shield/email-address-obfuscation/), [cookies](https://developers.cloudflare.com/fundamentals/reference/policies-compliances/cloudflare-cookies/)

**Standards and other**

- [OWASP Top 10:2025](https://top10.owasp.org/2025), [OWASP ASVS](https://asvs.owasp.org/), [ASVS 5.0 chapters](https://github.com/OWASP/ASVS/tree/v5.0.0/5.0/en)
- [Google Fonts privacy FAQ](https://developers.google.com/fonts/faq/privacy), [LG München I, 3 O 17493/20](https://www.gesetze-bayern.de/Content/Document/Y-300-Z-GRURRS-B-2022-N-612?view=Print)
- [Resend pricing](https://resend.com/pricing), [Resend domains](https://resend.com/docs/dashboard/domains/introduction), [Commissioner font licence](https://github.com/kosbarts/Commissioner)
