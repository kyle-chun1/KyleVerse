<div align="center">

# KyleVerse ✦

*An electronic gallery of the things I make, learn, and love.*

[**Explore KyleVerse ↗**](https://kyleverse.me)

</div>

---

KyleVerse is my personal corner of the internet: a growing collection of my projects, creative work, health, strategy games, and writing. It is intentionally a work in progress rather than a finished portfolio.

## Explore

| Section | What's inside |
| --- | --- |
| [Projects](https://kyleverse.me/projects) | GTO Satellite, Superset, Kyle's LLM Lab |
| Creative | Photography, video, music |
| Health | Cardio, strength, sport |
| Strategy | Poker, Super Smash Bros., League of Legends |
| [Writing](https://kyleverse.me/writing) | Essays, devotionals, prayers, news, and updates |

## Architecture

```mermaid
flowchart LR
    Q[Quarto + R] --> S[Public static pages]
    S --> W[Public Cloudflare Worker]
    W --> V[Visitors]
    D[(Cloudflare D1)] -->|Published posts only| W
    K[Kyle] --> A[Cloudflare Access]
    A --> E[Private Writing Studio]
    E --> D
```

The public website uses Quarto, HTML, CSS, and JavaScript. A separate authenticated Cloudflare Worker powers the private Writing Studio, with Markdown editing and a D1 database. Only published posts are exposed publicly; drafts and archived posts stay private. GitHub stores source code, not journal entries. GitHub Pages has been retired.

## Local development

**Requirements:** R, Quarto 1.11.9, and Node.js 22.19 or newer.

```bash
npm ci
npm run validate
```

This runs the R test suites, renders the website, checks its internal links, and runs the Worker authorization and writing workflow tests. No remote services are changed.

To preview the public website with its local Writing API:

```bash
npx wrangler d1 migrations apply kyleverse-posts --local --config cloudflare/wrangler.public.jsonc
npm run dev:public
```

Open the local URL printed by Wrangler. For the protected admin setup and release process, see [Cloudflare deployment instructions](cloudflare/DEPLOYMENT.md).

## Repository map

```text
assets/       Public Writing frontend
cloudflare/   Public/admin Workers and database migrations
images/       Site graphics and project icons
projects/     Individual project and interest pages
scripts/      R validation and link checks
tests/        Site and Worker tests
*.qmd         Core Quarto pages
styles.css    Site theme
```

## Release and privacy

- Validate changes locally and open a pull request for review.
- Deploy to Cloudflare only after explicit owner approval; merging a pull request does not deploy production.
- Keep credentials, private posts, generated output, and local database state out of Git.

---

<sub>Made by Kyle Chun · Always evolving.</sub>
