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
    generatedAt: null,
    currentPage: 1,
    filters: { source: 'all', severity: 'all', query: '', exploitedOnly: false },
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
    totalArticles: $('total-articles'),
    criticalCount: $('critical-count'),
    lastUpdate: $('last-update'),
    feedCount: $('feed-count'),
    feedTimestamp: $('feed-timestamp'),
    quickStats: $('quick-stats'),
    kevList: $('kev-list'),
    trendingCves: $('trending-cves'),
    sourceList: $('source-list'),
    staleBanner: $('stale-banner'),
    toastContainer: $('toast-container')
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
    const { source, severity, query, exploitedOnly } = state.filters;
    const q = query.trim().toLowerCase();
    state.filteredArticles = state.articles.filter((a) =>
        (source === 'all' || a.source === source) &&
        (severity === 'all' || a.severity === severity) &&
        (!exploitedOnly || a.kev) &&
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
}

function renderStale() {
    const ageH = state.generatedAt ? (Date.now() - state.generatedAt) / 3600000 : Infinity;
    const stale = ageH > CONFIG.STALE_HOURS;
    elements.staleBanner.hidden = !stale;
    if (stale) elements.staleBanner.textContent = `Data is ${Math.floor(ageH)} hours old. The scheduled update may have failed.`;
}

function explainBlock(article) {
    const L = window.LEARN;
    if (!L) return '';
    const key = L.tagPriority.find((t) => article.tags.includes(t));
    const info = key && L.tags[key];
    if (!info || key === 'generic') return '';
    const how = info.how ? `<p><strong>How it works:</strong> ${escapeHtml(info.how)}</p>` : '';
    const links = info.resources.map((r) =>
        `<a href="${safeUrl(r.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(r.label)}</a>`).join(', ');
    return `
        <details class="explain">
            <summary>Explain simply: ${escapeHtml(info.title)}</summary>
            <div class="explain-body">
                <p>${addGlossary(escapeHtml(info.simple))}</p>
                ${how}
                <p><strong>What you can do:</strong> ${escapeHtml(info.doThis)}</p>
                <p class="explain-links">Learn more: ${links}, <a href="learn.html#${escapeHtml(key)}">All about ${escapeHtml(info.title)}</a></p>
            </div>
        </details>`;
}

function createArticleCard(article) {
    const tagElements = article.tags.filter((t) => t !== 'generic').slice(0, 4).map((tag) =>
        `<span class="article-tag ${escapeHtml(tag)}">${escapeHtml(TAG_LABEL[tag] || tag)}</span>`).join('');
    const cveElements = article.cves.slice(0, 3).map((cve) =>
        `<a class="article-tag cve" href="https://nvd.nist.gov/vuln/detail/${encodeURIComponent(cve)}" target="_blank" rel="noopener noreferrer">${escapeHtml(cve)}</a>`).join('');
    const kev = article.kev
        ? '<span class="pill pill-kev" title="Listed by CISA as exploited by attackers right now">Actively exploited</span>' : '';
    const epss = article.epss
        ? `<span class="pill pill-epss" title="Estimated chance of attack in the next 30 days (EPSS) for ${escapeHtml(article.epss.cve)}">${Math.round(article.epss.score * 100)}% attack chance</span>` : '';

    return `
        <article class="article-card ${article.kev ? 'is-exploited' : ''}">
            <div class="article-header">
                <div class="article-source">
                    <span class="article-source-name">${escapeHtml(article.sourceName)}</span>
                </div>
                <time class="article-time" datetime="${article.publishedAt.toISOString()}">${formatRelativeTime(article.publishedAt)}</time>
            </div>
            <h3 class="article-title">${escapeHtml(article.title)}</h3>
            <p class="article-summary">${addGlossary(escapeHtml(article.description))}</p>
            <div class="article-tags">${kev}${epss}${cveElements}${tagElements}</div>
            ${explainBlock(article)}
            <div class="article-footer">
                <div class="article-severity">
                    <span class="severity-badge ${article.severity}">${SEVERITY_LABEL[article.severity] || 'Unrated'}</span>
                </div>
                <a href="${safeUrl(article.url)}" target="_blank" rel="noopener noreferrer" class="article-link">
                    Read more
                </a>
            </div>
        </article>`;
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
    elements.totalArticles.textContent = state.stats.total.toLocaleString();
    elements.criticalCount.textContent = state.stats.critical;
    elements.lastUpdate.textContent = state.generatedAt ? formatRelativeTime(state.generatedAt).toLowerCase() : 'never';
}

function renderSidebar() {
    const exploited = state.articles.filter((a) => a.kev).length;
    const row = (label, value) => `
        <div class="quick-stat"><span class="quick-stat-label">${label}</span>
        <span class="quick-stat-value">${value}</span></div>`;
    elements.quickStats.innerHTML =
        row('Exploited now', exploited) +
        row('Critical', state.stats.critical) +
        row('High', state.stats.high) +
        row('Medium', state.stats.medium) +
        row('Low', state.stats.low) +
        row('Unrated', state.stats.unknown);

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
}

function updateLoadingState(loading) {
    elements.refreshBtn.disabled = loading;
    elements.refreshBtn.textContent = loading ? 'Refreshing…' : 'Refresh';
}

// ---------- events ----------
function setupEventListeners() {
    elements.refreshBtn.addEventListener('click', () => refresh(true));
    elements.sourceFilter.addEventListener('change', (e) => { state.filters.source = e.target.value; applyFilters(); renderArticles(); });
    elements.severityFilter.addEventListener('change', (e) => { state.filters.severity = e.target.value; applyFilters(); renderArticles(); });
    elements.exploitedOnly.addEventListener('change', (e) => { state.filters.exploitedOnly = e.target.checked; applyFilters(); renderArticles(); });
    let t;
    elements.searchInput.addEventListener('input', (e) => {
        clearTimeout(t);
        t = setTimeout(() => { state.filters.query = e.target.value; applyFilters(); renderArticles(); }, 150);
    });
    elements.loadMoreBtn.addEventListener('click', () => { state.currentPage++; renderArticles(); });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') elements.toastContainer.innerHTML = '';
    });
}

async function init() {
    setupEventListeners();
    await refresh();
    setInterval(() => { if (document.visibilityState === 'visible') refresh(); }, CONFIG.REFRESH_MS);
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && state.generatedAt && Date.now() - state.generatedAt > CONFIG.REFRESH_MS) refresh();
    });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
window.SecurityPulse = { state, refresh };
