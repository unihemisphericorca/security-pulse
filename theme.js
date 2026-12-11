// Light/dark switch and the phone menu. Loaded in <head> so the page never flashes the wrong theme.
(function () {
    const root = document.documentElement;
    root.classList.add('js');
    let stored = null;
    try { stored = localStorage.getItem('sp-theme'); } catch { /* private mode */ }
    const system = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = (theme) => {
        root.dataset.theme = theme;
        const button = document.getElementById('theme-btn');
        if (!button) return;
        button.setAttribute('aria-checked', theme === 'dark');
        button.textContent = `Dark mode: ${theme === 'dark' ? 'on' : 'off'}`;
    };
    apply(stored || (system.matches ? 'dark' : 'light'));
    system.addEventListener('change', (e) => { if (!stored) apply(e.matches ? 'dark' : 'light'); });

    document.addEventListener('DOMContentLoaded', () => {
        apply(root.dataset.theme);
        document.getElementById('theme-btn')?.addEventListener('click', () => {
            stored = root.dataset.theme === 'dark' ? 'light' : 'dark';
            try { localStorage.setItem('sp-theme', stored); } catch { /* private mode */ }
            apply(stored);
        });
        const menu = document.getElementById('menu-btn');
        const side = document.getElementById('side');
        const setOpen = (open) => {
            side.classList.toggle('is-open', open);
            menu.setAttribute('aria-expanded', open);
            menu.textContent = open ? 'Close menu' : 'Menu';
        };
        menu?.addEventListener('click', () => setOpen(!side.classList.contains('is-open')));
        side?.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });
    });
})();
