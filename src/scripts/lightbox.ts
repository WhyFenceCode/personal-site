/**
 * Click any image in a post, case study or doc to see it larger: a dark full-screen view with the picture as big as it
 * fits and its caption underneath. Arrows (and ← →) move through the images of the same grid, or of the page; Esc,
 * the close button or a click outside the picture closes it, and focus goes back to the image. Images inside website
 * frames, code viewers and 3D models aren't included (they have their own behaviour).
 */
export {}; // a module, so its names stay its own

const SKIP = '.bf, .rv, .mv, a';
let dialog: HTMLDialogElement | null = null;
let list: HTMLImageElement[] = [], index = 0, opener: HTMLElement | null = null;

function captionOf(img: HTMLImageElement) {
  return img.closest<HTMLElement>('[data-zoom-caption]')?.dataset.zoomCaption || img.alt || '';
}

function build() {
  const d = document.createElement('dialog');
  d.className = 'lb';
  d.setAttribute('aria-label', 'Image');
  d.innerHTML = `
    <figure class="lb-fig"><img class="lb-img" alt=""><figcaption class="lb-cap"></figcaption></figure>
    <div class="lb-bar mono">
      <span class="lb-count" aria-live="polite"></span>
      <span class="lb-btns">
        <button type="button" class="lb-btn" data-lb="prev" aria-label="Previous image">←</button>
        <button type="button" class="lb-btn" data-lb="next" aria-label="Next image">→</button>
        <button type="button" class="lb-btn lb-close" data-lb="close">Close <span aria-hidden="true">×</span></button>
      </span>
    </div>`;
  d.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('[data-lb]');
    if (b) { const a = b.dataset.lb; if (a === 'close') close(); else go(a === 'next' ? 1 : -1); return; }
    if (!(e.target as Element).closest('.lb-img, .lb-bar, a')) close(); // a click outside the picture (links still work)
  });
  d.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
  });
  // Esc closes a <dialog> by itself (cancel, then close); either way the page gets its scrolling and focus back.
  d.addEventListener('cancel', done);
  d.addEventListener('close', done);
  document.body.append(d);
  return d;
}

function show() {
  const img = list[index], d = dialog!;
  const big = d.querySelector<HTMLImageElement>('.lb-img')!;
  big.src = img.currentSrc || img.src; big.alt = img.alt;
  big.style.filter = getComputedStyle(img).filter; // the same treatment as on the page (blog photos are greyscale)
  const cap = captionOf(img);
  const capEl = d.querySelector<HTMLElement>('.lb-cap')!;
  capEl.replaceChildren();
  if (cap) capEl.append(Object.assign(document.createElement('span'), { textContent: cap }));
  // The photo's credit, when it has one ("Photo: Jane Doe ↗ · CC BY 4.0"), built as elements, never as HTML.
  const src = img.closest<HTMLElement>('[data-zoom-credit]')?.dataset;
  if (src?.zoomCredit) {
    const line = Object.assign(document.createElement('span'), { className: 'lb-credit', textContent: 'Photo: ' });
    const url = src.zoomCreditUrl;
    line.append(url ? Object.assign(document.createElement('a'), { href: url, rel: 'noopener', textContent: `${src.zoomCredit} ↗` }) : src.zoomCredit);
    if (src.zoomLicense) line.append(` · ${src.zoomLicense}`);
    capEl.append(line);
  }
  capEl.hidden = !capEl.childNodes.length;
  d.querySelector('.lb-count')!.textContent = list.length > 1 ? `${index + 1} / ${list.length}` : '';
  d.querySelectorAll<HTMLButtonElement>('[data-lb="prev"], [data-lb="next"]').forEach((b) => (b.hidden = list.length < 2));
}
function go(step: number) { index = (index + step + list.length) % list.length; show(); }
function close() { dialog?.close(); done(); }
/** After closing: scrolling back, focus back on the image that was opened. Safe to run more than once. */
function done() {
  if (!document.documentElement.classList.contains('lb-open')) return;
  document.documentElement.classList.remove('lb-open');
  opener?.focus({ preventScroll: true });
}

function open(img: HTMLImageElement) {
  const group = img.closest('[data-zoom-group]');
  list = group ? [...group.querySelectorAll<HTMLImageElement>('img.zoomable')] : [...document.querySelectorAll<HTMLImageElement>('img.zoomable')].filter((i) => !i.closest('[data-zoom-group]'));
  index = Math.max(0, list.indexOf(img));
  opener = img;
  if (!dialog || !dialog.isConnected) dialog = build();
  show();
  document.documentElement.classList.add('lb-open');
  dialog.showModal();
  dialog.querySelector<HTMLButtonElement>('.lb-close')!.focus();
}

document.addEventListener('astro:page-load', () => {
  dialog = null;
  document.querySelectorAll<HTMLImageElement>('.prose-site img').forEach((img) => {
    if (img.closest(SKIP) || img.classList.contains('zoomable')) return;
    img.classList.add('zoomable');
    img.tabIndex = 0;
    img.setAttribute('role', 'button');
    img.setAttribute('aria-label', `Open image${img.alt ? `: ${img.alt}` : ''}`);
    img.addEventListener('click', () => open(img));
    img.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(img); } });
  });
});
