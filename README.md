# hideouts.io

Source for [hideouts.io](https://hideouts.io): independent apps, focused websites and evidence-first research. **Make the complicated useful.**

It's a static [Astro](https://astro.build) site. Public-source project pages use reviewed README snapshots. A separate curated catalog describes closed-source products, unpublished prototypes and selected public-source products without fetching private READMEs. Source availability and development stage are explicit.

- **Only allowlisted public repositories feed the GitHub-backed catalog.** Curated capability pages use reviewed public marketing fields instead of repository ingestion.
- **Apps, websites and experiments have distinct listings.** ParkHaven, Capability Atlas, FinSwimLA, Priority Board and Decision Continuity share capabilities while keeping application source private. New artwork is presented as promotional illustration rather than a screenshot or runtime demonstration.
- **Dark by default.** The site ignores the device's light/dark setting and always opens dark; the header toggle switches to light and remembers that choice in the browser only.
- **No tracking and no third-party website requests.** No analytics, no cookies, no external fonts or images. README images are included in the reviewed site snapshot. The separate Decision Continuity app stores sessions in the browser and supports local JSON export and import without uploading files.
- **Strict Content Security Policy on the main site pages.** Scripts and styles are allowed by hash only, with no `unsafe-inline`. The separate Decision Continuity app does not inherit the Astro page policy.
- **Local Evidence Atlas is a separate research explorer.** Its static application and retained research records live in `public/atlas/`, with their own local-only runtime policy. The [source and data notices](public/atlas/DATA-NOTICES.md) and [scoped license](public/atlas/LICENSE.txt) distinguish original code from third-party data; the website's code license does not grant rights in that mixed-source collection.

## Contents

- [Visual tour](#visual-tour)
- [Local development](#local-development)
- [The allowlist](#the-allowlist)
- [Curated capabilities and promotional media](#curated-capabilities-and-promotional-media)
- [Deployment](#deployment)

## Visual tour

The [app catalog](https://hideouts.io/apps/) groups tools by their actual purpose. Curated project pages keep source availability, preview status and capability descriptions together. Real screenshots appear separately from promotional illustrations and open at full size through ordinary links, with an optional keyboard-accessible lightbox.

![Hideouts project page with real screenshots, capture captions and capability cards.](public/screenshots/hideouts-site/project-gallery.webp)

Actual browser capture of the local website candidate, 2026-12-12; this is not evidence of a production deployment. The screenshots inside it show Decision Continuity's synthetic guided example. Their displayed example dates belong to fictional evidence records. New captures remain subject to independent media and production review.

## Local development

Requires Node 24 or later (see [`.nvmrc`](.nvmrc); `nvm use` picks it up).

```sh
npm ci
npm run build                          # verify the pinned snapshot, then build dist/ and search
npm run verify                         # publication boundaries, allowlist, links and search checks
npm run preview                        # serve dist/ at http://localhost:4321
```

Run everything CI runs (except the external link check) with:

```sh
npm test    # lint, formatting, types, build, publication boundaries, links and search
```

`npm run dev` also works for editing layouts, but the production build is the only way to test search and the Content Security Policy.

| Script                            | What it does                                                                                                                                                                                                            |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run content:fetch`           | Downloads README, metadata, latest release, contribution files, and README images for each allowlisted repo into `.cache/github/`.                                                                                      |
| `npm run content:render`          | Renders READMEs to HTML (GitHub alerts, diagrams, syntax highlighting), makes responsive WebP images (640/1200/2000px), and generates share images. Output goes to `src/generated/`, `public/media/`, and `public/og/`. |
| `npm run build`                   | `astro build`, verify and apply the reviewed site snapshot, then build the Pagefind search index.                                                                                                                       |
| `npm run verify`                  | Curated publication boundaries, `check:allowlist`, `check:links` and search result labels from built pages.                                                                                                             |
| `npm run check:allowlist`         | Fails if anything outside the allowlist appears in `dist/`.                                                                                                                                                             |
| `npm run check:links`             | Fails if any internal link, image, or `#anchor` in `dist/` doesn't resolve.                                                                                                                                             |
| `npm run lint`                    | ESLint for TypeScript and Astro, including accessibility rules (`eslint-plugin-jsx-a11y-x`).                                                                                                                            |
| `npm run format` / `format:check` | Prettier (with the Astro plugin).                                                                                                                                                                                       |
| `npm run typecheck`               | `astro check`: TypeScript and Astro diagnostics.                                                                                                                                                                        |
| `npm test`                        | All of the above except fetching content.                                                                                                                                                                               |

The reviewed snapshot (`src/generated/`, `public/media/`, `public/og/`, `src/styles/shiki.generated.css`, and `site-snapshot/`) is committed with the site. The build checks every pinned file against `site-snapshot/manifest.txt`. `.cache/` is local only and is not used by ordinary or production builds.

### Refreshing project content

`npm run content` fetches and renders the allowlisted repositories for review. It is a separate update operation, not a build step. Review its text, images, links, and generated outputs, then update and review the snapshot manifest, page fragments, and colophon source dates before merging. A changed or missing pinned file makes the normal build fail.

The fetch step never leaves a half-written local cache: each repository downloads into a temporary folder and replaces the old copy only when it's complete. If the API fails for a repository that has a cached copy, the fetch can keep that copy and print a warning. It fails when there is nothing to fall back on, or when an allowlisted repository has been deleted or made private: stale copies of those are never published.

A scoped import fetches one allowlisted project at an exact reviewed commit, without refreshing the existing project snapshots:

```sh
node scripts/fetch-github.ts local-evidence-atlas 15f6f2387ee8bf5718fc8f38c26462cc7a909db2
node scripts/render-content.ts local-evidence-atlas
```

The scoped fetch verifies the README's Git blob identity and SHA-256 and fails on any import error; it never substitutes an older cached revision. Scoped rendering checks that identity again and requires its syntax classes to exist in the reviewed stylesheet, preserving the shared CSS bytes. Review the new generated JSON and Open Graph image, add the actual commit date to the colophon source dates, and update the exact snapshot manifest before running `npm test`. Existing project files and dates remain unchanged.

A repository's **homepage** setting is linked ("Project site") only if it currently responds; a 4xx/5xx drops the link with a warning, so the site never points at a dead page.

## The allowlist

[`src/data/projects.ts`](src/data/projects.ts) defines the public repository ingestion allowlist. Other repositories are never fetched or rendered, including repositories created later. Curated public-source links in `src/data/showcase.ts` do not grant ingestion access. `check:allowlist` enforces repository-reference boundaries on every build. It fails on:

- any `hideouts-io/<repo>` reference without an explicit public-repository allowance, and
- the name of any private repository without a narrowly approved public marketing-name allowance, or anything on the fixed never-publish list in [`scripts/check-allowlist.ts`](scripts/check-allowlist.ts).

Marketing-name approval never permits a private repository URL, private README ingestion or a source-visibility change. The independent private artifact policy remains required for production publication.

It only warns when a README mentions another public repository that isn't listed yet. The renderer turns links to such repositories into plain text, so a README can mention a new project without stopping the deploy.

### Add a repository

1. Make sure the repository is public and its README is ready to publish.
2. Add an entry to `PROJECTS` in `src/data/projects.ts`:

   ```ts
   {
     slug: 'new-tool',             // URL: /apps/new-tool/ or /research/new-tool/
     repo: 'New-Tool',             // exact GitHub repository name
     kind: 'app',                  // 'app' or 'research'
     platforms: ['macOS'],         // 'macOS', 'iOS', 'Windows', 'Linux', 'ChromeOS'
     categories: ['security'],     // apps only; keys of CATEGORIES in projects.ts
     name: 'New Tool',
     tagline: 'One sentence that says why it matters.',
     summary: 'Two sentences for cards, search results, and share previews.',
     highlights: ['Four short', 'feature bullets', 'shown on the', 'app page'],
     traits: ['Read-only'],        // only claims the README actually states
     requires: ['macOS 13 or later'], // as the README states; shown next to the download
     signing: 'Ad-hoc signed · not notarized', // as the README states
     attested: false,              // true if releases carry GitHub build attestations
     editions: [{ slug: 'new-tool-swift', note: 'One line on how it differs.' }], // optional: other editions
     order: 9,
   },
   ```

3. Refresh and review the content snapshot, its manifest, and the page; then run `npm run build && npm run verify`.

The fields you write by hand (name, tagline, summary, highlights, traits, categories) are the curated layer. Everything else comes from GitHub: description, license, stars, latest release and checksums, last commit date, README, screenshots, logo, and whether the repo has Issues, Discussions, a contributing guide, and private vulnerability reporting.

**GitHub-backed status is never hand-written.** It's derived from releases: no release → "Source only", `v0.x` → "Pre-1.0", `v1.0`+ → "Released", archived repo → "Archived". Maturity notes that a README states explicitly (for example "Early-stage") go in `traits`.

**Categories** (`CATEGORIES` in `projects.ts`) drive the filters on `/apps/`, the category links on the home page, and "Related apps". Only add a category that at least one repository actually fits.

### Curated capabilities and promotional media

[`src/data/showcase.ts`](src/data/showcase.ts) is the canonical curated product catalog. Each entry contains a name, slug, kind (`app`, `website` or `experiment`), summary, capabilities, platforms, current stage and source availability. Closed-source and unpublished entries cannot contain a source URL. Only the independently reviewed public-source branch can link a product repository. Public review links are separate from source links; a review website is not evidence of working checkout, payments or public app distribution.

Static pages at `/projects/<slug>/` show capabilities and current stage. `/apps/` includes curated apps alongside the GitHub-backed tools; `/websites/` lists website projects. The homepage also lists experiments. Pagefind labels these results by their actual project kind. Native links and HTML work without JavaScript; no new island is needed.

Artwork under `public/branding/<slug>/` has desktop, tablet, mobile, project-card and share variants with explicit dimensions. Keep the visible **Promotional illustration** label. Original product artwork does not establish runtime behavior or distribution readiness. Every new binary requires its exact path and SHA-256 review in the existing private production policy before publication.

Real product captures live under `public/screenshots/<slug>/`. [`src/data/screenshots.ts`](src/data/screenshots.ts) records their titles, accessible descriptions, capture dates, edition and fixture boundaries; [`ProjectScreenshots.astro`](src/components/ProjectScreenshots.astro) renders the gallery without an island or a new dependency. Thumbnail links work without JavaScript. Source revisions, capture assertions and private review evidence stay outside the public repository. Do not replace an unavailable real capture with a generated image or infer a released app version from a screenshot.

Current-source capability overviews can be newer than the pinned README and downloadable package. Affected pages identify the reviewed source revision and label the retained README snapshot. Refreshing the actual README body, releases or screenshots remains a separate reviewed snapshot operation.

### Hide part of a README: `stripSections`

To leave a README section off the site without changing the README, list its heading text:

```ts
stripSections: ['Repository'],
```

This removes the heading and everything under it, up to the next heading of the same or higher level. The build warns if the heading isn't found.

### How READMEs are adapted

- The title, badge rows, and the README's own table of contents are removed; the site shows its own.
- A `> **Scope:** …` blockquote becomes the page's "Scope & boundaries" panel.
- A logo near the top becomes the app icon. Logos with transparent corners (a circle or badge) are shown as they are; square ones get a rounded tile.
- GitHub alerts (`> [!NOTE]`, `[!WARNING]`, …) become styled callouts.
- Sections titled "Raw evidence…" and "Direct observation vs. interpretation" become labeled panels.
- Mermaid diagrams become static light and dark SVGs, so no diagram JavaScript runs in the browser.
- Relative links point to GitHub. Links to other allowlisted repos point to their pages on this site.
- HTML is sanitized, and images from anywhere else are dropped.

## Deployment

[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) builds, checks, and deploys to GitHub Pages.

| Trigger                                  | Deploys?         | External link check |
| ---------------------------------------- | ---------------- | ------------------- |
| Push to `main`                           | No               | Blocking            |
| Pull request                             | No (checks only) | Blocking            |
| Nightly (06:17 UTC)                      | No               | Advisory            |
| `repository_dispatch` (`content-update`) | No               | Advisory            |
| Manual (`workflow_dispatch`)             | Yes              | Blocking            |

The nightly run validates the reviewed snapshot without publishing. A content-update dispatch also validates only; it does not fetch new README content:

```sh
gh api repos/hideouts-io/hideouts.io-public/dispatches -f event_type=content-update
```

To publish, manually run **Build and deploy** from `main`. The protected `site-policy-review` job requires independent approval and checks the exact packaged site against the current private release policy. A separate human approval in `github-pages` is required before deployment; the owner may approve that final job under the configured environment rules. Use the artifact and source identities from the same run when requesting production approval.

### One-time GitHub setup

1. Configure the protected `site-policy-review` and `github-pages` environments for the workflow's named reviewers, `main` branch restriction, and no administrator bypass. Set the stable inspector image and recipient certificate repository variables before a manual run. Finalize the private policy and its matching SHA-256 as environment secrets after reviewing that run's encrypted candidate and before approving `site-policy-review`; the deployment environment receives the same approved policy and digest for its independent freshness check.
2. **Settings → Pages → Build and deployment → Source:** GitHub Actions.
3. **Settings → Pages → Custom domain:** `hideouts.io`, then tick **Enforce HTTPS** once the certificate is issued.
4. **Organization/account settings → Pages → Verified domains:** add `hideouts.io` and create the TXT record GitHub shows you. This stops anyone else from claiming the domain on GitHub Pages.

## DNS for hideouts.io

At your DNS provider:

| Type  | Name                                  | Value                                     |
| ----- | ------------------------------------- | ----------------------------------------- |
| A     | `@`                                   | `185.199.108.153`                         |
| A     | `@`                                   | `185.199.109.153`                         |
| A     | `@`                                   | `185.199.110.153`                         |
| A     | `@`                                   | `185.199.111.153`                         |
| AAAA  | `@`                                   | `2606:50c0:8000::153`                     |
| AAAA  | `@`                                   | `2606:50c0:8001::153`                     |
| AAAA  | `@`                                   | `2606:50c0:8002::153`                     |
| AAAA  | `@`                                   | `2606:50c0:8003::153`                     |
| CNAME | `www`                                 | `hideouts-io.github.io`                   |
| TXT   | `_github-pages-challenge-hideouts-io` | _(value shown when verifying the domain)_ |

Remove any other A, AAAA, or CNAME records for `@` and `www`. DNS can take up to 24 hours to propagate. Check it with:

```sh
dig hideouts.io +noall +answer -t A
dig www.hideouts.io +noall +answer -t CNAME
```

Once the records resolve, GitHub issues the HTTPS certificate automatically. Enable **Enforce HTTPS** after that.

## Research pages

Each write-up gets a Key findings box (curated in `projects.ts`), a revision history from the README's recent commits, and a "Cite this write-up" panel with APA and BibTeX. GitHub topics shared by more than one project get a page under `/topics/` (language and framework tags, and topics shared only by editions of one tool, are skipped; see `src/lib/topics.ts`).

## Trust pages

- **[/verify/](https://hideouts.io/verify/)** explains checksums, GitHub build attestations, `codesign`, and opening non-notarized apps. Its release table and attestation example come from GitHub data plus `signing`/`attested` in `projects.ts`.
- App pages show release version, requirements, signing status, and an expandable SHA-256 panel next to the download button.

## Security model

- **Content Security Policy.** Astro emits a `<meta>` CSP with SHA-256 hashes for every script and style. Only `'self'` is allowed for everything else, `frame-src` and `object-src` are `'none'`, and the one extra source is `'wasm-unsafe-eval'`, which the Pagefind search index needs to run WebAssembly (it doesn't allow JavaScript `eval`).
- **Inline handlers and inline `style` attributes are blocked by the CSP,** so don't add them. Put behavior in `src/scripts/site.ts` and styling in classes.
- **Framing guard.** GitHub Pages can't send `X-Frame-Options` or a CSP `frame-ancestors` header, so a script in `<head>` ([`Base.astro`](src/layouts/Base.astro)) detects when another site loads a page in a frame, hides the content, shows an "Open hideouts.io" link, and tries to break out to the top window. A frame that disables scripts entirely can get around it; the site has no forms, logins, or actions, so there's nothing to trick a visitor into clicking. For header-level protection, put the site behind Cloudflare (see below).
- **Response headers.** GitHub Pages controls its own headers. [`public/_headers`](public/_headers) holds the full set (HSTS, `frame-ancestors`, `Permissions-Policy`, and more) and applies automatically if the site is hosted on Cloudflare Pages. If you keep GitHub Pages but proxy the domain through Cloudflare, add the same headers with a Cloudflare Transform Rule.
- **Vulnerability reports:** see [/security/](https://hideouts.io/security/) and [`/.well-known/security.txt`](public/.well-known/security.txt). Update the `Expires` date in `security.txt` before it lapses (currently 2027-09-24).

## Project layout

```text
scripts/
  fetch-github.ts      GitHub API → .cache/github/
  render-content.ts    README → HTML, images, diagrams, share images
  check-allowlist.ts   build fails on non-allowlisted repos
  check-links.ts       build fails on broken internal links
.github/
  workflows/deploy.yml checks, build, and GitHub Pages deploy
  dependabot.yml       weekly npm and Actions updates
src/
  data/projects.ts     public repository allowlist and GitHub-backed copy
  data/showcase.ts     curated capabilities, stage, source availability and artwork
  lib/content.ts       typed loader for generated content
  layouts/Base.astro   <head>, SEO, theme, header/footer
  components/          cards, icons, README body with table of contents
  lib/seo.ts           canonical URLs and schema.org helpers
  pages/               home, apps, projects, websites, research, topics and trust pages
  scripts/site.ts      theme toggle, copy buttons, table of contents, filters, lightbox, search
  styles/global.css    design tokens (dark and light), README styles
public/                favicon, CNAME, robots.txt, security.txt, _headers, og.png
  branding/            local project illustrations and approved brand assets
  decision-continuity/  separately built browser app served at /decision-continuity/
```

## License

The main Astro site's source code is released under the [MIT License](LICENSE). The Decision Continuity browser bundle is built from a separate source project; this README does not state a license for it. Listed project content belongs to each project and is published under that project's own license. Capability descriptions and promotional media do not release or license the underlying closed-source application code. Apple, macOS, and iOS are trademarks of Apple Inc.; hideouts is not affiliated with Apple.
