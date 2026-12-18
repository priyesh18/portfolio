// Run: node test.mjs
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { toDays, last30, newsworthy, clean, pickNews, REPOS } from "./scripts/commits.mjs";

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

t("page loads data relatively and links every holding's live app", () => {
  const html = readFileSync("site/index.html", "utf8");
  assert.match(html, /fetch\('data\.json'\)/);
  assert.doesNotMatch(html, /sample text|sample values|placeholder/i, "no placeholder copy on the live site");
  for (const r of REPOS) assert.ok(r.url.startsWith("https://"), r.url);
});

// Regression: the tambola repo is priyesh18/tambola (local folder next-gen-tambola); a wrong name 404'd the data build.
t("deploy checks out every project repo, by its GitHub name, into repos/<dir>", () => {
  const yml = readFileSync(".github/workflows/deploy.yml", "utf8");
  const checkouts = [...yml.matchAll(/repository: ([\w-]+\/[\w.-]+),.*?path: repos\/([\w.-]+)/g)].map(m => [m[1], m[2]]);
  assert.deepEqual(checkouts.sort(), REPOS.map(r => [r.repo, r.dir]).sort());
  assert.equal(REPOS.find(r => r.dir === "next-gen-tambola").repo, "priyesh18/tambola");
});
