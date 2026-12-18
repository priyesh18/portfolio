// Builds site/data.json: one holding per GitHub repo tagged with the `portfolio` topic.
// Price = cumulative commits; plus news (commit subjects), CI status and roadmap issues.
// Usage: node scripts/commits.mjs > site/data.json
// Needs `git` and an authenticated `gh` (GH_TOKEN) that can read the repos, with `gh auth setup-git` done.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const OWNER = "priyesh18";
export const TOPIC = "priyeshpatel-me"; // not "portfolio": other old repos already use that one
const DIR = process.env.REPOS_DIR || "repos";
const PALETTE = ["#8fd0ff", "#ffd166", "#7be0bd", "#ffb3cf", "#c9b8ff", "#ffc29a", "#a8e6ff", "#d7f0c2"];

// Hand-tuned copy for existing projects, keyed by repo name. New repos need no entry:
// they get defaults from their GitHub name, description, homepage and topics.
export const OVERRIDES = {
  sudoku: { ticker: "SUDK", name: "Sudoku", url: "https://games.priyeshpatel.me/sudoku/", why: "Hints that teach you how to think.", tags: ["Vanilla JS", "PWA", "Offline"], color: "#8fd0ff" },
  tambola: { ticker: "TMBL", name: "Tambola", url: "https://games.priyeshpatel.me/tambola/", why: "Housie with a food twist.", tags: ["Vite", "PWA"], color: "#ffd166" },
  betterrun: { ticker: "BRUN", name: "betterRun", url: "https://games.priyeshpatel.me/betterrun/", why: "Cats racing across cities, online.", tags: ["Canvas", "WebSockets", "Workers"], color: "#7be0bd" },
  "budget-app": { ticker: "BDGT", name: "Budget", url: "https://budget-demo.priyeshpatel.me", why: "Knows my accounts, bills and loans. Demo data.", tags: ["Next.js", "SQL", "Vercel"], color: "#ffb3cf" },
};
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

// "my-cool_app" -> "My cool app"; ticker = first 4 letters, upper case.
const title = s => { const w = s.replace(/[-_]+/g, " ").trim(); return w[0].toUpperCase() + w.slice(1); };
export const autoTicker = s => (s.replace(/[^a-z]/gi, "").slice(0, 4) || "PROJ").toUpperCase();
// One `gh repo list` entry (+ its position) -> display fields; OVERRIDES win.
export function describe(repo, i, overrides = OVERRIDES) {
  const topics = (repo.repositoryTopics || []).map(t => t.name ?? t).filter(t => t !== TOPIC);
  const base = {
    ticker: autoTicker(repo.name), name: title(repo.name), url: repo.homepageUrl || null,
    why: repo.description || "", tags: topics, color: PALETTE[i % PALETTE.length],
  };
  return { repo: repo.nameWithOwner, branch: repo.defaultBranchRef?.name || "main", ...base, ...overrides[repo.name] };
}

const git = (p, ...a) => execFileSync("git", ["-C", p, ...a], { encoding: "utf8" });
const gh = (...a) => JSON.parse(execFileSync("gh", a, { encoding: "utf8" }));

// Treeless clone (history only, no file contents) or fetch if already there.
function sync(repo) {
  const p = `${DIR}/${repo.split("/")[1]}`;
  if (existsSync(p)) git(p, "fetch", "-q", "origin");
  else execFileSync("git", ["clone", "-q", "--filter=blob:none", "--no-checkout", `https://github.com/${repo}.git`, p]);
  return p;
}

export function build(today = new Date().toISOString().slice(0, 10)) {
  const repos = gh("repo", "list", OWNER, "--topic", TOPIC, "--limit", "100", "--no-archived",
    "--json", "name,nameWithOwner,description,homepageUrl,repositoryTopics,defaultBranchRef");
  if (!repos.length) throw new Error(`No repos of ${OWNER} have the '${TOPIC}' topic (or the token can't see them).`);
  const news = [], roadmap = [];
  const holdings = repos.sort((a, b) => a.name.localeCompare(b.name)).map((r, i) => {
    const { repo, branch, ...h } = describe(r, i), p = sync(repo), ref = `origin/${branch}`;
    const days = toDays(git(p, "log", ref, "--no-merges", "--format=%ad", "--date=short"));
    for (const line of git(p, "log", ref, "--no-merges", "--format=%ad\t%s", "--date=short", "-60").split("\n").filter(Boolean)) {
      const [date, text] = line.split("\t");
      news.push({ date, ticker: h.ticker, text });
    }
    const run = gh("run", "list", "-R", repo, "-L", "1", "--json", "conclusion,status");
    const ci = run[0] ? (run[0].conclusion || run[0].status) : "n/a";
    for (const is of gh("issue", "list", "-R", repo, "--label", "roadmap", "--json", "title,milestone"))
      roadmap.push({ ticker: h.ticker, title: is.title, when: is.milestone?.dueOn?.slice(0, 7) || null, proposed: false });
    return { ...h, days, total: days.reduce((s, [, n]) => s + n, 0), last30: last30(days, today), since: days[0]?.[0], ci };
  }).filter(h => h.total > 0).sort((a, b) => b.total - a.total);
  return { asOf: today, holdings, news: pickNews(news), roadmap: roadmap.length ? roadmap : PROPOSED };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) console.log(JSON.stringify(build()));
