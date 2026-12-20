// Run: node test.mjs
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { toDays, last30, newsworthy, clean, pickNews, describe, autoTicker, OVERRIDES, TOPIC } from "./scripts/commits.mjs";

const t = (name, fn) => { fn(); console.log("ok -", name); };

t("toDays counts commits per day, oldest first", () => {
  assert.deepEqual(toDays("2026-12-01\n2026-12-01\n2026-11-30\n"), [["2026-11-30", 1], ["2026-12-01", 2]]);
  assert.deepEqual(toDays(""), []);
});

t("last30 counts only the 30 days up to today", () => {
  const days = [["2026-10-01", 5], ["2026-11-18", 1], ["2026-11-19", 2], ["2026-12-18", 3], ["2026-12-19", 9]];
  assert.equal(last30(days, "2026-12-18"), 5); // Nov 18 is 30 days back (excluded); a future-dated commit is ignored
});

t("news drops infra chores", () => {
  for (const s of ["Pin Node 26 via .node-version and use it in publish CI (#5)", "Race server: allow games.priyeshpatel.me, drop priyesh18.github.io",
    "Bump service worker cache so installed copies get the notes fix", "Sync demo with a new commit so Vercel deploys it (#126)"])
    assert.equal(newsworthy(s), false, s);
});

t("news never leaks personal-finance details from the budget app", () => {
  for (const s of ["Investments: Fidelity monthly history, stale-feed guard", "Loan: balance chart on the Loan page",
    "Owner setup: enter the loan, add remittance rules", "Accounts: link a second bank account"])
    assert.equal(newsworthy(s), false, s);
});

t("news keeps feature headlines and strips PR numbers", () => {
  assert.ok(newsworthy("Online multiplayer: quick play, room codes, bots fill empty seats"));
  assert.equal(clean("Icons: lucide icons replace every emoji (#116)"), "Icons: lucide icons replace every emoji");
});

t("pickNews caps headlines per project and overall, newest first", () => {
  const items = [];
  for (let d = 1; d <= 5; d++) for (const ticker of ["A", "B", "C", "D", "E"]) items.push({ date: `2026-12-0${d}`, ticker, text: `Feature ${d}` });
  const out = pickNews(items);
  assert.equal(out.length, 8);
  assert.equal(out[0].date, "2026-12-05");
  for (const tk of "ABCDE") assert.ok(out.filter(n => n.ticker === tk).length <= 2);
});

t("only the site's own files ship (no scripts, tests or resumes under other names)", () => {
  const shipped = readdirSync("site").filter(f => f !== "data.json" && f !== ".DS_Store").sort();
  assert.deepEqual(shipped, ["Priyesh-Patel-Resume.pdf", "favicon.svg", "index.html"]);
});

t("page loads data relatively and has no hard-coded project list", () => {
  const html = readFileSync("site/index.html", "utf8");
  assert.match(html, /fetch\('data\.json'\)/);
  assert.doesNotMatch(html, /sample text|sample values|placeholder/i, "no placeholder copy on the live site");
  assert.doesNotMatch(html, /SUDK|TMBL|ZOOM|BDGT/, "project copy comes from data.json, not the page");
});

t("a new repo with only the topic gets sensible defaults from GitHub", () => {
  const h = describe({ name: "chess-clock", nameWithOwner: "priyesh18/chess-clock", description: "A clock for blitz.",
    homepageUrl: "https://games.priyeshpatel.me/chess/", repositoryTopics: [{ name: "priyeshpatel-me" }, { name: "pwa" }],
    defaultBranchRef: { name: "main" } }, 5, {});
  assert.deepEqual([h.ticker, h.name, h.url, h.why, h.tags, h.repo, h.branch],
    ["CHES", "Chess clock", "https://games.priyeshpatel.me/chess/", "A clock for blitz.", ["pwa"], "priyesh18/chess-clock", "main"]);
  assert.match(h.color, /^#[0-9a-f]{6}$/);
});

t("a repo with no homepage has no Buy link, and an empty description stays empty", () => {
  const h = describe({ name: "secret-tool", nameWithOwner: "priyesh18/secret-tool", description: null, homepageUrl: "", repositoryTopics: null }, 0, {});
  assert.equal(h.url, null);
  assert.equal(h.why, "");
  assert.deepEqual(h.tags, []);
  assert.equal(h.branch, "main");
});

t("overrides keep the hand-tuned copy for existing projects", () => {
  const h = describe({ name: "zoomies", nameWithOwner: "priyesh18/zoomies", homepageUrl: "", repositoryTopics: [] }, 0);
  assert.equal(h.ticker, "ZOOM");
  assert.equal(h.name, "Zoomies");
  assert.equal(h.url, "https://games.priyeshpatel.me/zoomies/");
  // Regression: these repos are named tambola/zoomies on GitHub (local folders differ); overrides are keyed by GitHub name.
  for (const k of ["sudoku", "tambola", "zoomies", "budget-app"]) assert.ok(OVERRIDES[k], k);
});

t("tickers are four upper-case letters even for odd names", () => {
  assert.equal(autoTicker("x2-y"), "XY");
  assert.equal(autoTicker("123"), "PROJ");
});

t("deploy discovers projects instead of checking out a fixed list", () => {
  const yml = readFileSync(".github/workflows/deploy.yml", "utf8");
  assert.doesNotMatch(yml, /repository: priyesh18\//, "no hard-coded project checkouts");
  assert.match(yml, /gh auth setup-git && node scripts\/commits\.mjs/);
});

// Regression: the generic `portfolio` topic pulled in an unrelated old repo (gatsby-portfolio).
t("projects are found by a topic only this site uses", () => {
  assert.equal(TOPIC, "priyeshpatel-me");
  assert.notEqual(TOPIC, "portfolio");
});

// Regression: five articles shipped without links; every research note must link to the article.
t("every research note links to its article", () => {
  const html = readFileSync("site/index.html", "utf8");
  const block = html.slice(html.indexOf("const posts="), html.indexOf("$('#posts')"));
  const rows = [...block.matchAll(/\['([^']|\\')+?','(https:\/\/[^']+)'/g)];
  assert.equal(rows.length, 7);
});

// Regression: on phones the page scrolled sideways. The nowrap publication label in a
// research-note row shrank below its text, and the one-column grid grew to fit it.
t("phone layout: nowrap labels don't shrink, one-column grids can't grow past the screen", () => {
  const css = readFileSync("site/index.html", "utf8");
  assert.match(css.match(/\.list span\{[^}]*\}/)[0], /flex:none/);
  assert.doesNotMatch(css, /grid-template-columns:\s*1fr\s*[;}]/);
});
