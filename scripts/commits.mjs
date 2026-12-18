// Builds site/data.json: per-project commit history ("price"), news, CI status and roadmap.
// Usage: PROJECTS=<dir holding the project checkouts> node scripts/commits.mjs > site/data.json
// Needs `git` and an authenticated `gh` (GH_TOKEN) that can read the private project repos.
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

export const REPOS = [
  { ticker: "SUDK", name: "Sudoku", dir: "sudoku", repo: "priyesh18/sudoku", url: "https://games.priyeshpatel.me/sudoku/" },
  { ticker: "TMBL", name: "Tambola", dir: "next-gen-tambola", repo: "priyesh18/tambola", url: "https://games.priyeshpatel.me/tambola/" },
  { ticker: "BRUN", name: "betterRun", dir: "betterRun", repo: "priyesh18/betterrun", url: "https://games.priyeshpatel.me/betterrun/" },
  { ticker: "BDGT", name: "Budget", dir: "budget-app", repo: "priyesh18/budget-app", url: "https://budget-demo.priyeshpatel.me" },
];
// Shown until real issues labelled `roadmap` exist in the project repos.
export const PROPOSED = [
  { ticker: "BRUN", title: "A second city to race in", when: "2027-01", proposed: true },
  { ticker: "BDGT", title: "Visual polish pass on real-looking data", when: "2027-01", proposed: true },
];

// "2026-12-01\n2026-12-01\n2026-11-30" -> [["2026-11-30",1],["2026-12-01",2]]
export function toDays(log) {
  const m = new Map();
  for (const d of log.split("\n").filter(Boolean)) m.set(d, (m.get(d) || 0) + 1);
  return [...m].sort((a, b) => a[0].localeCompare(b[0]));
}
// Commits in the 30 days up to and including `today` (YYYY-MM-DD).
export function last30(days, today) {
  const cut = new Date(today + "T00:00:00Z"); cut.setUTCDate(cut.getUTCDate() - 30);
  const c = cut.toISOString().slice(0, 10);
  return days.filter(([d]) => d > c && d <= today).reduce((s, [, n]) => s + n, 0);
}
// Headline-worthy commits only: no infra chores, no personal-finance details from the budget app.
const INFRA = /\b(CI|Pin|Publish|Bump|Test|Sync|Mirror|lint|cache|caches|service worker|Merge|Prepare|allow|icon)\b/i;
const PRIVATE = /\b(Fidelity|loan|loans|remittance|account|accounts|S&P|salary|balance)\b/i;
export const newsworthy = s => !INFRA.test(s) && !PRIVATE.test(s);
export const clean = s => s.replace(/\s*\(#\d+\)$/, "");
// Newest first, at most `per` headlines per project, `max` overall.
export function pickNews(items, per = 2, max = 8) {
  const out = [], seen = {};
  for (const n of [...items].sort((a, b) => b.date.localeCompare(a.date))) {
    if (!newsworthy(n.text) || (seen[n.ticker] = (seen[n.ticker] || 0) + 1) > per) continue;
    out.push({ ...n, text: clean(n.text) });
  }
  return out.slice(0, max);
}

const git = (p, ...a) => execFileSync("git", ["-C", p, ...a], { encoding: "utf8" });
const gh = (...a) => JSON.parse(execFileSync("gh", a, { encoding: "utf8" }));
const branch = p => { for (const b of ["main", "master"]) try { git(p, "rev-parse", "--verify", "-q", b); return b; } catch {} return "HEAD"; };

export function build(root, today = new Date().toISOString().slice(0, 10)) {
  const news = [], roadmap = [];
  const holdings = REPOS.map(({ dir, repo, ...r }) => {
    const p = `${root}/${dir}`, b = branch(p);
    const days = toDays(git(p, "log", b, "--no-merges", "--format=%ad", "--date=short"));
    for (const line of git(p, "log", b, "--no-merges", "--format=%ad\t%s", "--date=short", "-60").split("\n").filter(Boolean)) {
      const [date, text] = line.split("\t");
      news.push({ date, ticker: r.ticker, text });
    }
    const run = gh("run", "list", "-R", repo, "-L", "1", "--json", "conclusion,status");
    const ci = run[0] ? (run[0].conclusion || run[0].status) : "n/a";
    for (const i of gh("issue", "list", "-R", repo, "--label", "roadmap", "--json", "title,milestone"))
      roadmap.push({ ticker: r.ticker, title: i.title, when: i.milestone?.dueOn?.slice(0, 7) || null, proposed: false });
    return { ...r, days, total: days.reduce((s, [, n]) => s + n, 0), last30: last30(days, today), since: days[0]?.[0], ci };
  });
  return { asOf: today, holdings, news: pickNews(news), roadmap: roadmap.length ? roadmap : PROPOSED };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(build(process.env.PROJECTS || "repos")));
}
