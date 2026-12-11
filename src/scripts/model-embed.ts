/**
 * 3D models placed in Markdown with ::model{src="…"} (lib/embeds.mjs). Three.js is only downloaded on pages that have
 * one, and each model only starts once it scrolls near the screen. Moving to another page removes them.
 */
export {}; // a module, so its names stay its own

let stops: (() => void)[] = [];

document.addEventListener('astro:page-load', () => {
  const figs = [...document.querySelectorAll<HTMLElement>('[data-model-embed]')];
  if (!figs.length) return;
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      io.unobserve(e.target);
      start(e.target as HTMLElement);
    }
  }, { rootMargin: '300px 0px' });
  figs.forEach((f) => io.observe(f));
  stops.push(() => io.disconnect());
});

async function start(fig: HTMLElement) {
  const stageEl = fig.querySelector<HTMLElement>('[data-model-stage]')!, note = fig.querySelector<HTMLElement>('[data-model-note]');
  const { mountModel } = await import('./model-viewer');
  const hint = note?.dataset.hint ?? '';
  stops.push(mountModel(stageEl, {
    src: fig.dataset.src!,
    angle: { turn: Number(fig.dataset.turn ?? 54), tilt: Number(fig.dataset.tilt ?? 26) },
    onState: (s) => {
      fig.dataset.state = s;
      if (note) note.textContent = s === 'error' ? `Couldn't load ${fig.dataset.src}` : s === 'loading' ? 'Loading model…' : hint;
    },
  }));
}

document.addEventListener('astro:before-swap', () => { stops.forEach((s) => s()); stops = []; });
