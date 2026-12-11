/**
 * Security Pulse - Live Hacking News Dashboard
 * Reads data/feed.json, which scripts/build-data.mjs regenerates on every deploy.
 * No third-party proxy and no API calls from the visitor's browser.
 */

const CONFIG = {
    DATA_URL: 'data/feed.json',
    ARTICLES_PER_PAGE: 20,
    REFRESH_MS: 5 * 60 * 1000,
    STALE_HOURS: 12
};

const state = {
    articles: [],
    filteredArticles: [],
    sources: [],
    kev: [],
    kevDaily: [],
    generatedAt: null,
    currentPage: 1,
    filters: { source: 'all', severity: 'all', query: '', exploitedOnly: false, savedOnly: false },
    stats: { total: 0, critical: 0, high: 0, medium: 0, low: 0, unknown: 0, bySource: {} },
    isLoading: false
};

const $ = (id) => document.getElementById(id);
const elements = {
    articlesGrid: $('articles-grid'),
    loadMoreBtn: document.querySelector('.btn-load-more'),
    refreshBtn: $('refresh-btn'),
    sourceFilter: $('source-filter'),
    severityFilter: $('severity-filter'),
    searchInput: $('search-input'),
    exploitedOnly: $('exploited-only'),
    lastUpdate: $('last-update'),
    feedCount: $('feed-count'),
    feedTimestamp: $('feed-timestamp'),
    quickStats: $('quick-stats'),
    kevList: $('kev-list'),
    trendingCves: $('trending-cves'),
    sourceList: $('source-list'),
    staleBanner: $('stale-banner'),
    toastContainer: $('toast-container'),
    savedOnly: $('saved-only'),
    story: $('story'),
    storyBody: $('story-body'),
    storySave: $('story-save'),
    storyPrev: $('story-prev'),
    storyNext: $('story-next')
};

// ---------- utilities ----------
function escapeHtml(text) {
    return String(text ?? '').replace(/[&<>"']/g, (c) => (
        { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    ));
}

// Only http(s) links are ever rendered as links.
function safeUrl(u) {
    try {
        const url = new URL(u);
        return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '#';
    } catch { return '#'; }
}

function formatRelativeTime(date) {
    const minutes = Math.floor((Date.now() - date) / 60000);
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return days < 7 ? `${days}d ago` : date.toLocaleDateString();
}

const SEVERITY_LABEL = { critical: 'Critical', high: 'High', medium: 'Medium', low: 'Low', unknown: 'Unrated' };

const TAG_LABEL = { cve: 'CVE', zero_day: 'Zero-day', exploit: 'Exploit', ransomware: 'Ransomware', malware: 'Malware', phishing: 'Phishing', breach: 'Breach', patch: 'Patch', vuln: 'Vulnerability' };

// Wraps known jargon in a keyboard-focusable tooltip. Input must already be HTML-escaped.
function addGlossary(escapedText) {
    const terms = Object.keys(window.LEARN?.glossary || {});
    if (!terms.length) return escapedText;
    const re = new RegExp(`\\b(${terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b`, 'gi');
    const lookup = Object.fromEntries(terms.map((t) => [t.toLowerCase(), t]));
    const seen = new Set();
    return escapedText.replace(re, (match) => {
        const key = lookup[match.toLowerCase()];
        if (!key || seen.has(key)) return match; // explain each term once per card
        seen.add(key);
        return `<abbr class="gloss" tabindex="0" data-tip="${escapeHtml(window.LEARN.glossary[key])}">${match}</abbr>`;
    });
}

function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.setAttribute('role', 'status');
    toast.innerHTML = `
        <span class="toast-message">${escapeHtml(message)}</span>
        <button class="toast-close" aria-label="Close">&times;</button>`;
    toast.querySelector('.toast-close').addEventListener('click', () => toast.remove());
    elements.toastContainer.appendChild(toast);
    setTimeout(() => toast.remove(), 5000);
}

// ---------- data ----------
async function loadData() {
    const res = await fetch(`${CONFIG.DATA_URL}?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const d = await res.json();
    state.generatedAt = new Date(d.generatedAt);
    state.sources = d.sources || [];
    state.kev = d.kev || [];
    state.kevDaily = d.kevDaily || [];
    state.articles = (d.articles || []).map((a) => ({ ...a, publishedAt: new Date(a.publishedAt) }));
    const bySource = {};
    const sources = state.sources.reduce((m, s) => (m[s.id] = s, m), {});
    state.articles.forEach((a) => {
        const s = sources[a.source] || { name: a.source, icon: '📄', color: '#888' };
        a.sourceName = s.name; a.sourceIcon = s.icon;
        bySource[a.source] = (bySource[a.source] || 0) + 1;
    });
    const stats = { total: state.articles.length, critical: 0, high: 0, medium: 0, low: 0, unknown: 0, bySource };
    state.articles.forEach((a) => { stats[a.severity] = (stats[a.severity] || 0) + 1; });
    state.stats = stats;
}

async function refresh(manual = false) {
    if (state.isLoading) return;
    state.isLoading = true;
    updateLoadingState(true);
    try {
        await loadData();
        applyFilters();
        renderAll();
        if (manual) showToast(`Loaded ${state.articles.length} articles`, 'success');
    } catch (error) {
        console.error('Failed to load feed:', error);
        showToast('Could not load the feed. Try again in a minute.', 'error');
        elements.feedCount.textContent = 'Feed unavailable';
    } finally {
        state.isLoading = false;
        updateLoadingState(false);
    }
}

// ---------- filtering ----------
function applyFilters() {
    const { source, severity, query, exploitedOnly, savedOnly } = state.filters;
    const q = query.trim().toLowerCase();
    state.filteredArticles = state.articles.filter((a) =>
        (source === 'all' || a.source === source) &&
        (severity === 'all' || a.severity === severity) &&
        (!exploitedOnly || a.kev) &&
        (!savedOnly || saved.has(a.id)) &&
        (!q || `${a.title} ${a.description} ${a.cves.join(' ')}`.toLowerCase().includes(q))
    );
    state.currentPage = 1;
}

// ---------- rendering ----------
function renderAll() {
    renderArticles();
    renderStats();
    renderSidebar();
    renderStale();
    renderChart();
}

const dayLabel = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' });

// One bar per day. A table with the same numbers sits underneath.
function renderChart() {
    const days = state.kevDaily;
    if (!days.length) { $('chart-summary').textContent = 'The CISA list could not be loaded.'; return; }
    const total = days.reduce((n, d) => n + d.count, 0);
    const max = Math.max(1, ...days.map((d) => d.count));
    const say = (d) => `${dayLabel(d.date)}: ${d.count} ${d.count === 1 ? 'flaw' : 'flaws'}`;
    $('chart-summary').textContent = `${total} in the last 30 days. ${days[days.length - 1].count} today. Busiest day: ${max}.`;
    $('daily-chart').replaceChildren(...days.map((d) => {
        const column = document.createElement('button');
        column.type = 'button';
        column.className = 'chart-col';
        column.setAttribute('aria-label', say(d));
        const bar = document.createElement('span');
        bar.className = 'chart-bar';
        bar.style.height = `${(d.count / max) * 100}%`;
        column.append(bar);
        const show = () => { $('chart-readout').textContent = say(d); };
        ['pointerenter', 'focus', 'click'].forEach((e) => column.addEventListener(e, show));
        return column;
    }));
    $('chart-from').textContent = dayLabel(days[0].date);
    $('chart-to').textContent = dayLabel(days[days.length - 1].date);
    $('chart-rows').innerHTML = [...days].reverse().map((d) => `<tr><td>${escapeHtml(dayLabel(d.date))}</td><td>${Number(d.count)}</td></tr>`).join('');
}

function renderStale() {
    const ageH = state.generatedAt ? (Date.now() - state.generatedAt) / 3600000 : Infinity;
    const stale = ageH > CONFIG.STALE_HOURS;
    elements.staleBanner.hidden = !stale;
    if (stale) elements.staleBanner.textContent = `Data is ${Math.floor(ageH)} hours old. The scheduled update may have failed.`;
}

// ---------- cards ----------
// One honest "how much should I care" label, from the data only.
function vibe(article) {
    if (article.kev) return { key: 'now', text: '🚨 Update now' };
    if (article.severity === 'critical' || article.severity === 'high') return { key: 'heads', text: '👀 Heads up' };
    return { key: 'fyi', text: '💡 Good to know' };
}

function tldr(article) {
    const first = article.description.split(/(?<=[.!?])\s+(?=[A-Z])/)[0] || '';
    return first.length > 150 ? `${first.slice(0, 147).replace(/\s+\S*$/, '')}…` : first;
}

function createArticleCard(article) {
    return `
        <article class="article-card ${article.severity === 'critical' ? 'is-critical' : ''}">
            <div class="article-header">
                ${article.severity === 'unknown' ? '' : `<span class="severity-badge ${article.severity}">${SEVERITY_LABEL[article.severity]}</span>`}
                ${article.kev ? '<span class="vibe vibe-now">🚨 Update now</span>' : ''}
                <span>${escapeHtml(article.sourceName)}</span>
                <time datetime="${article.publishedAt.toISOString()}">${formatRelativeTime(article.publishedAt)}</time>
                ${saved.has(article.id) ? '<span>Saved</span>' : ''}
            </div>
            <h3 class="article-title"><button class="story-open" data-id="${escapeHtml(article.id)}">${escapeHtml(article.title)}</button></h3>
            <p class="article-summary">${escapeHtml(tldr(article))}</p>
        </article>`;
}

// ---------- story view (stays on this site) ----------
const SAVE_KEY = 'sp-saved';
const saved = new Set((() => { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || []; } catch { return []; } })());
let currentId = null;

function storyList() {
    return state.filteredArticles.some((a) => a.id === currentId) ? state.filteredArticles : state.articles;
}

function renderStory(article) {
    currentId = article.id;
    const L = window.LEARN;
    const key = L?.tagPriority.find((t) => article.tags.includes(t)) || 'generic';
    const info = L?.tags[key];
    const v = vibe(article);
    const list = storyList();
    const index = list.findIndex((a) => a.id === article.id);
    const chips = [
        ...article.cves.slice(0, 3).map((c) => `<span class="article-tag cve">${escapeHtml(c)}</span>`),
        `<span class="severity-badge ${article.severity}">${SEVERITY_LABEL[article.severity] || 'Unrated'}</span>`,
        article.epss ? `<span class="pill">${Math.round(article.epss.score * 100)}% chance of attack in 30 days</span>` : ''
    ].join('');
    const block = (title, text) => text ? `<section><h3>${title}</h3><p>${text}</p></section>` : '';

    elements.storyBody.innerHTML = `
        <div class="article-header"><span class="vibe vibe-${v.key}">${v.text}</span><span>${index + 1} of ${list.length}</span></div>
        <h2 id="story-title">${escapeHtml(article.title)}</h2>
        ${block('The tea', addGlossary(escapeHtml(article.description)))}
        ${info && key !== 'generic' ? block('Wait, what is that?', addGlossary(escapeHtml(`${info.simple} ${info.how}`))) : ''}
        ${block('Your move', escapeHtml(info?.doThis || ''))}
        <div class="article-tags">${chips}</div>
        <p class="story-source">${key !== 'generic' ? `<a href="learn.html#${escapeHtml(key)}">Learn this properly</a> ` : ''}
            <a href="${safeUrl(article.url)}" target="_blank" rel="noopener noreferrer">Source: ${escapeHtml(article.sourceName)}</a></p>`;

    elements.storySave.textContent = saved.has(article.id) ? 'Saved ✓' : 'Save';
    elements.storySave.setAttribute('aria-pressed', saved.has(article.id));
    elements.storyPrev.disabled = index <= 0;
    elements.storyNext.disabled = index >= list.length - 1;
    elements.storyBody.scrollTop = 0;
}

const storyHash = (id) => `#story=${encodeURIComponent(id)}`;

function openStory(id) {
    const article = state.articles.find((a) => a.id === id);
    if (!article) return;
    if (elements.story.open) history.replaceState(history.state, '', storyHash(id));
    else history.pushState({ story: true }, '', storyHash(id));
    renderStory(article);
    if (!elements.story.open) elements.story.showModal();
}

// Keeps the view in step with the address bar (back button, shared links).
function syncFromHash() {
    let id = null;
    try { if (location.hash.startsWith('#story=')) id = decodeURIComponent(location.hash.slice(7)); } catch { /* bad link */ }
    const article = id && state.articles.find((a) => a.id === id);
    if (article) {
        renderStory(article);
        if (!elements.story.open) elements.story.showModal();
    } else if (elements.story.open) elements.story.close();
}

// Done directly (not from the dialog's "close" event, which can arrive late or not at all).
function closeStory() {
    elements.story.close();
    if (!location.hash.startsWith('#story=')) return;
    if (history.state?.story) history.back();
    else history.replaceState(null, '', location.pathname + location.search);
}

function step(direction) {
    const list = storyList();
    const next = list[list.findIndex((a) => a.id === currentId) + direction];
    if (next) openStory(next.id);
}

function toggleSave() {
    if (saved.has(currentId)) saved.delete(currentId); else saved.add(currentId);
    try { localStorage.setItem(SAVE_KEY, JSON.stringify([...saved])); } catch { /* private mode */ }
    elements.storySave.textContent = saved.has(currentId) ? 'Saved ✓' : 'Save';
    elements.storySave.setAttribute('aria-pressed', saved.has(currentId));
    if (state.filters.savedOnly) applyFilters();
    renderArticles();
}

async function share() {
    const article = state.articles.find((a) => a.id === currentId);
    if (!article) return;
    const url = location.href;
    try {
        if (navigator.share) await navigator.share({ title: article.title, url });
        else { await navigator.clipboard.writeText(url); showToast('Link copied', 'success'); }
    } catch (error) {
        if (error.name !== 'AbortError') showToast('Could not share. Copy the address bar instead.', 'error');
    }
}

function setupStory() {
    elements.articlesGrid.addEventListener('click', (e) => {
        const button = e.target.closest('.story-open, .article-card');
        const id = button?.querySelector?.('.story-open')?.dataset.id || button?.dataset.id;
        if (id) openStory(id);
    });
    elements.storyPrev.addEventListener('click', () => step(-1));
    elements.storyNext.addEventListener('click', () => step(1));
    elements.storySave.addEventListener('click', toggleSave);
    $('story-share').addEventListener('click', share);
    $('story-close').addEventListener('click', closeStory);
    elements.story.addEventListener('click', (e) => { if (e.target === elements.story) closeStory(); });
    elements.story.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft') step(-1);
        if (e.key === 'ArrowRight') step(1);
    });
    // Esc key: close through closeStory so the address bar is tidied too.
    elements.story.addEventListener('cancel', (e) => { e.preventDefault(); closeStory(); });
    window.addEventListener('popstate', syncFromHash);
}

function renderArticles() {
    const end = state.currentPage * CONFIG.ARTICLES_PER_PAGE;
    const shown = state.filteredArticles.slice(0, end);
    elements.feedCount.textContent = `${state.filteredArticles.length} articles`;
    elements.feedTimestamp.textContent = '';

    if (shown.length === 0) {
        elements.articlesGrid.innerHTML = `
            <p class="article-card empty-state">No articles match your filters. Clear the search or choose All.</p>`;
        elements.loadMoreBtn.style.display = 'none';
        return;
    }
    elements.articlesGrid.innerHTML = shown.map(createArticleCard).join('');
    elements.loadMoreBtn.style.display = end < state.filteredArticles.length ? 'flex' : 'none';
}

function renderStats() {
    elements.lastUpdate.textContent = state.generatedAt ? formatRelativeTime(state.generatedAt).toLowerCase() : 'never';
}

function renderSidebar() {
    const count = (key, label, value) => `
        <div class="quick-stat count-${key}"><span class="quick-stat-value">${value}</span> <span class="quick-stat-label">${label}</span></div>`;
    elements.quickStats.innerHTML =
        ['critical', 'high', 'medium', 'low', 'unknown'].map((k) => count(k, SEVERITY_LABEL[k], state.stats[k])).join('');

    elements.kevList.innerHTML = state.kev.length ? state.kev.map((k) => `
        <a class="trending-item kev-item" href="https://nvd.nist.gov/vuln/detail/${encodeURIComponent(k.cve)}" target="_blank" rel="noopener noreferrer">
            <span class="trending-cve-id">${escapeHtml(k.cve)}</span>
            ${k.ransomware ? '<span class="trending-cve-score critical" title="Used by ransomware gangs">Ransomware</span>' : ''}
            <span class="trending-cve-desc">${escapeHtml(k.vendor)} ${escapeHtml(k.product)}</span>
        </a>`).join('') : '<div class="trending-item">List unavailable</div>';

    const cveArticles = state.articles.filter((a) => a.cves.length).slice(0, 5);
    elements.trendingCves.innerHTML = cveArticles.length ? cveArticles.map((a) => `
        <div class="trending-item">
            <span class="trending-cve-id">${escapeHtml(a.cves[0])}</span>
            <span class="trending-cve-score ${a.severity}">${SEVERITY_LABEL[a.severity]}</span>
            <span class="trending-cve-desc">${escapeHtml(a.title.length > 60 ? a.title.slice(0, 60) + '…' : a.title)}</span>
        </div>`).join('') : '<div class="trending-item">No CVEs in current feed</div>';

    elements.sourceList.innerHTML = state.sources.map((s) => `
        <div class="source-item">
            <span class="source-name">${escapeHtml(s.name)}</span>
            <span class="source-count">${state.stats.bySource[s.id] || 0}</span>
            <span class="source-status ${s.status === 'active' ? '' : 'failed'}" ${s.status === 'active' ? '' : `title="${escapeHtml(s.error || 'Failed')}"`}>${s.status === 'active' ? 'ok' : 'failed'}</span>
        </div>`).join('');

    const current = elements.sourceFilter.value || 'all';
    elements.sourceFilter.innerHTML = '<option value="all">All sources</option>' +
        state.sources.map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)}</option>`).join('');
    elements.sourceFilter.value = current;
    markActiveFilters();
}

function updateLoadingState(loading) {
    elements.refreshBtn.disabled = loading;
    elements.refreshBtn.textContent = loading ? 'Refreshing…' : 'Refresh';
}

// ---------- events ----------
// A filter that is narrowing the list looks different from one that is not.
function markActiveFilters() {
    [elements.sourceFilter, elements.severityFilter].forEach((el) => el.classList.toggle('is-active', el.value !== 'all'));
    elements.searchInput.classList.toggle('is-active', elements.searchInput.value.trim() !== '');
}

function setupEventListeners() {
    ['change', 'input'].forEach((e) => document.querySelector('.toolbar').addEventListener(e, markActiveFilters));
    elements.refreshBtn.addEventListener('click', () => refresh(true));
    elements.sourceFilter.addEventListener('change', (e) => { state.filters.source = e.target.value; applyFilters(); renderArticles(); });
    elements.severityFilter.addEventListener('change', (e) => { state.filters.severity = e.target.value; applyFilters(); renderArticles(); });
    elements.exploitedOnly.addEventListener('change', (e) => { state.filters.exploitedOnly = e.target.checked; applyFilters(); renderArticles(); });
    let t;
    elements.searchInput.addEventListener('input', (e) => {
        clearTimeout(t);
        t = setTimeout(() => { state.filters.query = e.target.value; applyFilters(); renderArticles(); }, 150);
    });
    elements.savedOnly.addEventListener('change', (e) => { state.filters.savedOnly = e.target.checked; applyFilters(); renderArticles(); });
    elements.loadMoreBtn.addEventListener('click', () => { state.currentPage++; renderArticles(); });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') elements.toastContainer.innerHTML = '';
    });
}

async function init() {
    setupEventListeners();
    setupStory();
    await refresh();
    syncFromHash();
    setInterval(() => { if (document.visibilityState === 'visible') refresh(); }, CONFIG.REFRESH_MS);
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && state.generatedAt && Date.now() - state.generatedAt > CONFIG.REFRESH_MS) refresh();
    });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
window.SecurityPulse = { state, refresh };
