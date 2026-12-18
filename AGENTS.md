# portfolio

priyeshpatel.me: a personal portfolio styled as a stock page for "$PRIY". Side projects are holdings whose price is their cumulative commit count. Public repo, served by GitHub Pages.

## Layout
- `site/`: exactly what ships (`index.html`, `favicon.svg`, the résumé PDF). `site/data.json` is generated, never committed.
- `scripts/commits.mjs`: reads the project repos' git history and `gh` (CI status, `roadmap` issues) and prints data.json. The project list (tickers, repos, live URLs) lives in `REPOS` there.
- `test.mjs`: `node test.mjs`. Covers the data logic, the news filter, and that only site files ship.

## Data and deploy
- `.github/workflows/deploy.yml` runs on push to main, Mon and Thu 14:00 UTC, and on demand. It checks out the four private project repos with the `PORTFOLIO_READ_TOKEN` secret, builds data.json, and deploys `site/` to Pages.
- `PORTFOLIO_READ_TOKEN`: a fine-grained PAT, read-only (Contents, Issues, Actions, Metadata), limited to sudoku, tambola, betterrun and budget-app. Without it the deploy fails on purpose; there is no stale fallback.
- Local preview: `PROJECTS=.. node scripts/commits.mjs > site/data.json && npx serve site` (any static server).
- Upcoming releases come from open issues labelled `roadmap` in the project repos (milestone due date = month shown). With none, `PROPOSED` in commits.mjs is shown.

## Rules
- News headlines come from commit subjects. Anything about the budget app's real finances must stay out: extend `PRIVATE` in commits.mjs (with a test) rather than editing data.json.
- No placeholder copy on the live site (a test checks for it). If a fact isn't known, leave the item out.
- Adding a project: add it to `REPOS`, add a checkout step in deploy.yml, add the repo to the token's access, and give it `META` copy in `site/index.html`.
- Browser storage is prefixed `portfolio-` (see Projects/AGENTS.md).
