// Builds data/feed.json at deploy time (GitHub Action, or `node scripts/build-data.mjs` locally).
// Runs server-side, so there is no CORS, no third-party proxy and no rate limit in the browser.
import { mkdir, writeFile } from 'node:fs/promises';
import {
  parseFeed, safeUrl, extractCves, classifyTags, classifySeverity, severityFromScore, parseDate, stripHtml,
} from './lib.mjs';

const UA = 'security-pulse-bot (+https://github.com/unihemisphericorca/security-pulse)';
const TIMEOUT = 20000;
const MAX_ARTICLES = 150;
const MAX_AGE_DAYS = 45; // drop frozen/abandoned feeds' old posts

const RSS_SOURCES = [
  { id: 'thehackernews', name: 'The Hacker News', icon: '📰', url: 'https://feeds.feedburner.com/TheHackersNews', category: 'news', color: '#ff6b35' },
  { id: 'bleepingcomputer', name: 'BleepingComputer', icon: '💻', url: 'https://www.bleepingcomputer.com/feed/', category: 'news', color: '#e83e8c' },
  { id: 'krebsonsecurity', name: 'Krebs on Security', icon: '🔐', url: 'https://krebsonsecurity.com/feed/', category: 'news', color: '#dc3545' },
  { id: 'darkreading', name: 'Dark Reading', icon: '🌑', url: 'https://www.darkreading.com/rss.xml', category: 'news', color: '#6f42c1' },
  { id: 'securityweek', name: 'SecurityWeek', icon: '📡', url: 'https://www.securityweek.com/feed/', category: 'news', color: '#fd7e14' },
  { id: 'wired', name: 'WIRED Security', icon: '🔌', url: 'https://www.wired.com/feed/category/security/latest/rss', category: 'news', color: '#000000' },
  { id: 'cisa', name: 'CISA Advisories', icon: '🏛️', url: 'https://www.cisa.gov/cybersecurity-advisories/all.xml', category: 'advisory', color: '#0d6efd' },
];
const GH_SOURCE = { id: 'github_advisories', name: 'GitHub Advisories', icon: '🐙', category: 'advisory', color: '#8b949e' };
const KEV_URL = 'https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json';

async function get(url, headers = {}) {
  const res = await fetch(url, { headers: { 'User-Agent': UA, ...headers }, signal: AbortSignal.timeout(TIMEOUT), redirect: 'follow' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res;
}

async function loadKev() {
  try {
    const j = await (await get(KEV_URL)).json();
    const list = j.vulnerabilities || [];
    return { map: new Map(list.map((v) => [v.cveID, v])), status: 'active' };
  } catch (e) {
    console.warn('KEV failed:', e.message);
    return { map: new Map(), status: 'error', error: e.message };
  }
}

async function loadEpss(cves) {
  const out = new Map();
  for (let i = 0; i < cves.length; i += 50) {
    try {
      const batch = cves.slice(i, i + 50).join(',');
      const j = await (await get(`https://api.first.org/data/v1/epss?cve=${batch}`)).json();
      for (const r of j.data || []) out.set(r.cve, { score: +r.epss, percentile: +r.percentile });
    } catch (e) { console.warn('EPSS batch failed:', e.message); }
  }
  return out;
}

async function loadRss(src) {
  const items = parseFeed(await (await get(src.url)).text());
  return items.map((i) => ({ title: i.title, description: i.description, url: i.link, date: parseDate(i.date), declared: null, guid: i.link }));
}

// Advisory descriptions are Markdown; the cards show plain text.
function plain(md) {
  return String(md || '')
    .replace(/^#{1,6}\s*(summary|details|impact|description)?\s*$/gim, ' ')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/```|`|\*\*|__/g, '')
    .replace(/(^|\s)_([^_\n]+)_(?=\s|$)/g, '$1$2');
}

async function loadGithub() {
  const headers = { Accept: 'application/vnd.github+json' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const list = await (await get('https://api.github.com/advisories?per_page=40&type=reviewed', headers)).json();
  return list.map((a) => ({
    title: `${plain(a.summary)}${a.cve_id ? ` (${a.cve_id})` : ''}`,
    description: stripHtml(plain(a.description)).slice(0, 700),
    url: a.html_url, date: parseDate(a.published_at),
    declared: ['critical', 'high', 'medium', 'low'].includes(a.severity) ? a.severity : severityFromScore(a.cvss?.score),
    guid: a.ghsa_id,
  }));
}

const sources = [];
const raw = [];
const kev = await loadKev();

await Promise.all([
  ...RSS_SOURCES.map(async (s) => {
    try { raw.push(...(await loadRss(s)).map((x) => ({ ...x, s }))); sources.push({ ...pub(s), status: 'active' }); }
    catch (e) { console.warn(`${s.name} failed:`, e.message); sources.push({ ...pub(s), status: 'error', error: e.message }); }
  }),
  (async () => {
    try { raw.push(...(await loadGithub()).map((x) => ({ ...x, s: GH_SOURCE }))); sources.push({ ...pub(GH_SOURCE), status: 'active' }); }
    catch (e) { console.warn('GitHub Advisories failed:', e.message); sources.push({ ...pub(GH_SOURCE), status: 'error', error: e.message }); }
  })(),
]);

function pub(s) { return { id: s.id, name: s.name, icon: s.icon, category: s.category, color: s.color }; }

const cutoff = Date.now() - MAX_AGE_DAYS * 864e5;
const seen = new Set();
let articles = raw
  .map((r) => {
    const url = safeUrl(r.url);
    if (!url || !r.date || Date.parse(r.date) < cutoff || Date.parse(r.date) > Date.now() + 864e5) return null;
    const description = r.description.length > 600 ? `${r.description.slice(0, 600).replace(/\s+\S*$/, '')}…` : r.description;
    const text = `${r.title} ${description}`;
    const cves = extractCves(text);
    const isKev = cves.some((c) => kev.map.has(c));
    return {
      id: r.guid || url, title: r.title, description, url,
      source: r.s.id, publishedAt: r.date,
      tags: classifyTags(text), cves, kev: isKev,
      severity: classifySeverity(text, { kev: isKev, declared: r.declared }),
    };
  })
  .filter(Boolean)
  .filter((a) => (seen.has(a.url) ? false : seen.add(a.url)))
  .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
  .slice(0, MAX_ARTICLES);

const epss = await loadEpss([...new Set(articles.flatMap((a) => a.cves))]);
articles = articles.map((a) => {
  const best = a.cves.map((c) => ({ cve: c, ...epss.get(c) })).filter((e) => e.score !== undefined).sort((x, y) => y.score - x.score)[0];
  return { ...a, epss: best ? { cve: best.cve, score: best.score, percentile: best.percentile } : null };
});

const recentKev = [...kev.map.values()]
  .sort((a, b) => b.dateAdded.localeCompare(a.dateAdded))
  .slice(0, 8)
  .map((v) => ({
    cve: v.cveID, vendor: v.vendorProject, product: v.product, name: v.vulnerabilityName,
    dateAdded: v.dateAdded, action: v.requiredAction, ransomware: v.knownRansomwareCampaignUse === 'Known',
  }));

// Flaws added to CISA's list on each of the last 30 days (UTC), zeros included.
const addedOn = new Map();
for (const v of kev.map.values()) addedOn.set(v.dateAdded, (addedOn.get(v.dateAdded) || 0) + 1);
const kevDaily = kev.status === 'active' ? Array.from({ length: 30 }, (_, i) => {
  const date = new Date(Date.now() - (29 - i) * 864e5).toISOString().slice(0, 10);
  return { date, count: addedOn.get(date) || 0 };
}) : [];

const okNews = sources.filter((s) => s.status === 'active').length;
if (okNews === 0 || articles.length === 0) {
  console.error('No sources produced articles; refusing to overwrite the live data.');
  process.exit(1);
}

await mkdir('data', { recursive: true });
await writeFile('data/feed.json', JSON.stringify({
  generatedAt: new Date().toISOString(),
  sources: sources.sort((a, b) => a.name.localeCompare(b.name)),
  kevStatus: kev.status,
  kev: recentKev,
  kevDaily,
  articles,
}));
console.log(`OK: ${articles.length} articles, ${okNews}/${sources.length} sources, ${recentKev.length} KEV, ${epss.size} EPSS`);
