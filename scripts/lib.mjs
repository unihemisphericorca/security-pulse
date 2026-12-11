// Pure helpers shared by the build script and the tests. No network here.

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

export function decodeEntities(s) {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => safeChar(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => safeChar(parseInt(d, 10)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);
}

function safeChar(code) {
  try { return String.fromCodePoint(code); } catch { return ''; }
}

export function stripHtml(s) {
  let out = s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  // Twice: feeds often hold HTML that is itself entity-escaped (&lt;p&gt;).
  for (let i = 0; i < 2; i++) out = decodeEntities(out.replace(/<[^>]*>/g, ' '));
  return out.replace(/\s+/g, ' ').trim();
}

function tag(block, name) {
  const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'));
  return m ? m[1].trim() : '';
}

// Tolerant RSS 2.0 / Atom parser. Good enough for news feeds; not a general XML parser.
export function parseFeed(xml) {
  const blocks = xml.match(/<item[\s>][\s\S]*?<\/item>|<entry[\s>][\s\S]*?<\/entry>/gi) || [];
  return blocks.map((b) => {
    let link = stripHtml(tag(b, 'link'));
    if (!link) {
      const m = b.match(/<link[^>]*href=["']([^"']+)["']/i);
      link = m ? decodeEntities(m[1]) : '';
    }
    return {
      title: stripHtml(tag(b, 'title')),
      link,
      date: stripHtml(tag(b, 'pubDate') || tag(b, 'published') || tag(b, 'updated') || tag(b, 'dc:date')),
      description: stripHtml(tag(b, 'description') || tag(b, 'summary') || tag(b, 'content:encoded') || tag(b, 'content')),
    };
  }).filter((i) => i.title && i.link);
}

// Only ever link to http(s). Blocks javascript:, data:, etc.
export function safeUrl(u) {
  try {
    const url = new URL(u);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch { return null; }
}

export function extractCves(text) {
  const m = text.match(/CVE-\d{4}-\d{4,7}/gi);
  return m ? [...new Set(m.map((x) => x.toUpperCase()))] : [];
}

// Word-boundary matching: "update" inside "updated" no longer counts, "poc" inside "pocket" neither.
const TAG_PATTERNS = {
  cve: /\bCVE-\d{4}-\d{4,7}\b/i,
  zero_day: /\bzero[- ]?days?\b|\b0[- ]?days?\b/i,
  exploit: /\bexploit(?:s|ed|ing|ation)?\b|\bproof[- ]of[- ]concept\b|\bPoC\b|\bremote code execution\b|\bRCE\b/,
  ransomware: /\bransomware\b|\bextortion\b/i,
  malware: /\bmalware\b|\btrojan\b|\bbackdoor\b|\bbotnet\b|\bspyware\b|\binfostealer\b|\bstealer\b|\bwiper\b/i,
  phishing: /\bphish(?:ing|ed)?\b|\bsocial engineering\b|\bcredential theft\b|\bsmishing\b|\bvishing\b/i,
  breach: /\bdata breach\b|\bbreach(?:ed|es)?\b|\bdata leak\b|\bleaked\b|\bstolen\b|\bexposed (?:data|records|database)\b/i,
  patch: /\bpatch(?:es|ed)?\b|\bsecurity updates?\b|\bhotfix\b|\bmitigations?\b/i,
  vuln: /\bvulnerabilit(?:y|ies)\b|\bflaws?\b|\bweakness(?:es)?\b/i,
};

export function classifyTags(text) {
  const tags = Object.entries(TAG_PATTERNS).filter(([, re]) => re.test(text)).map(([t]) => t);
  return tags.length ? tags : ['generic'];
}

const RANK = { unknown: 0, low: 1, medium: 2, high: 3, critical: 4 };

export function severityFromScore(score) {
  if (!(score >= 0 && score <= 10)) return 'unknown';
  if (score >= 9) return 'critical';
  if (score >= 7) return 'high';
  if (score >= 4) return 'medium';
  if (score > 0) return 'low';
  return 'unknown';
}

// Severity comes only from explicit evidence. No evidence = "unknown" (shown as "Unrated"),
// never a guess from stray digits.
export function classifySeverity(text, { kev = false, declared = null } = {}) {
  let sev = 'unknown';
  if (declared && RANK[declared] !== undefined) sev = declared;

  const cvss = text.match(/\bCVSS(?:\s*v?\d(?:\.\d)?)?(?:\s*(?:base\s*)?score)?\s*(?:of|is|:|=|rating of)?\s*(\d{1,2}(?:\.\d)?)\b/i);
  if (cvss) sev = maxSev(sev, severityFromScore(parseFloat(cvss[1])));

  if (/\b(?:critical|maximum)[- ]severity\b|\bcritical (?:vulnerabilit|flaw|bug|rce|security|zero-day|patch)/i.test(text)) sev = maxSev(sev, 'critical');
  else if (/\bhigh[- ]severity\b|\bhigh[- ]risk (?:vulnerabilit|flaw|bug)/i.test(text)) sev = maxSev(sev, 'high');
  else if (/\b(?:medium|moderate)[- ]severity\b/i.test(text)) sev = maxSev(sev, 'medium');
  else if (/\blow[- ]severity\b/i.test(text)) sev = maxSev(sev, 'low');

  // Known to be attacked right now: never lower than "high".
  if (kev) sev = maxSev(sev, 'high');
  return sev;
}

function maxSev(a, b) { return RANK[b] > RANK[a] ? b : a; }

export function parseDate(s) {
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}
