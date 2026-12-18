# portfolio

priyeshpatel.me: a personal portfolio styled as a stock page for "$PRIY". Side projects are holdings whose price is their cumulative commit count. Public repo, served by GitHub Pages.

## Layout
- `site/`: exactly what ships (`index.html`, `favicon.svg`, the résumé PDF). `site/data.json` is generated, never committed.
- `scripts/commits.mjs`: finds the projects, clones their history (treeless, into `repos/`), reads CI status and `roadmap` issues with `gh`, and prints data.json.
- `test.mjs`: `node test.mjs`. Covers the data logic, the news filter, and that only site files ship.

## Data and deploy
- `.github/workflows/deploy.yml` runs on push to main, Mon and Thu 14:00 UTC, and on demand. With the `PORTFOLIO_READ_TOKEN` secret it builds data.json and deploys `site/` to Pages.
- **Projects are discovered**: every non-archived repo of priyesh18 with the `priyeshpatel-me` topic (not `portfolio`: old repos use that). Defaults come from the repo: homepage = Buy link (none = "Private"), description = one-liner, other topics = tech tags, name and ticker from the repo name. `OVERRIDES` in commits.mjs (keyed by GitHub repo name) hand-tunes any of these.
- `PORTFOLIO_READ_TOKEN`: a fine-grained PAT, read-only (Contents, Issues, Actions, Metadata), all repositories. Without it the deploy fails on purpose; there is no stale fallback.
- Local preview: `node scripts/commits.mjs > site/data.json` (uses your `gh` login), then any static server on `site/`.
- Upcoming releases come from open issues labelled `roadmap` in the project repos (milestone due date = month shown). With none, `PROPOSED` in commits.mjs is shown.

## Rules
- News headlines come from commit subjects. Anything about the budget app's real finances must stay out: extend `PRIVATE` in commits.mjs (with a test) rather than editing data.json.
- No placeholder copy on the live site (a test checks for it). If a fact isn't known, leave the item out.
- Adding a project: give its repo the `priyeshpatel-me` topic, a homepage and a description. It appears on the next run (push here or run Deploy to see it now). Remove the topic to delist it.
- Browser storage is prefixed `portfolio-` (see Projects/AGENTS.md).
