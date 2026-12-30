function render(payload) {
    if (!payload || typeof payload !== 'object') return;
    const titleEl = document.getElementById('title');
    const subtitleEl = document.getElementById('subtitle');
    const ctaEl = document.getElementById('cta');
    if (typeof payload.title === 'string' && payload.title) titleEl.textContent = payload.title;
    if (typeof payload.subtitle === 'string') {
        subtitleEl.textContent = payload.subtitle;
        subtitleEl.hidden = !payload.subtitle;
    }
    if (typeof payload.ctaLabel === 'string' && payload.ctaLabel) ctaEl.textContent = payload.ctaLabel;
}

window.liveUpgrade.get().then(render).catch(() => {});
window.liveUpgrade.onUpdate(render);

document.getElementById('cta').addEventListener('click', () => {
    void window.liveUpgrade.open();
});
