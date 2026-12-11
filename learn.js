// Renders learn.html from content.js. All strings are set with textContent, so nothing is parsed as HTML.
(function () {
    const L = window.LEARN;
    const el = (tag, props = {}, ...kids) => {
        const n = document.createElement(tag);
        Object.entries(props).forEach(([k, v]) => (k === 'text' ? (n.textContent = v) : n.setAttribute(k, v)));
        kids.forEach((k) => n.append(k));
        return n;
    };
    const link = (l) => el('a', { href: l.url, target: '_blank', rel: 'noopener noreferrer', text: l.label });
    const links = (arr) => {
        const ul = el('ul');
        arr.forEach((l) => ul.append(el('li', {}, link(l))));
        return ul;
    };

    const tags = document.getElementById('tags');
    L.tagPriority.filter((k) => k !== 'generic').forEach((k) => {
        const t = L.tags[k];
        const card = el('section', { class: 'learn-card', id: k }, el('h3', { text: t.title }),
            el('p', { text: t.simple }));
        if (t.how) card.append(el('p', {}, el('strong', { text: 'How it works: ' }), t.how));
        card.append(el('p', {}, el('strong', { text: 'What you can do: ' }), t.doThis));
        card.append(el('p', {}, el('strong', { text: 'Learn more:' })), links(t.resources));
        tags.append(card);
    });

    const road = document.getElementById('roadmap-list');
    L.roadmap.forEach((s) => {
        const ol = el('ol');
        s.steps.forEach((x) => ol.append(el('li', { text: x })));
        road.append(el('section', { class: 'learn-card' }, el('h3', { text: s.stage }),
            el('p', {}, el('strong', { text: 'Goal: ' }), s.goal), ol, links(s.links)));
    });

    const gl = document.getElementById('glossary-list');
    Object.keys(L.glossary).sort((a, b) => a.localeCompare(b)).forEach((k) => {
        gl.append(el('dt', { text: k }), el('dd', { text: L.glossary[k] }));
    });
})();
