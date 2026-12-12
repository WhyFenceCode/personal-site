/**
 * The Copy button on code snippets (lib/embeds.mjs frames every fenced code block). Hidden until this runs, so it never
 * shows without the script. Copies the code exactly as written, then says "Copied" for a moment.
 */
export {}; // a module, so its names stay its own

document.addEventListener('astro:page-load', () => {
  document.querySelectorAll<HTMLButtonElement>('[data-copy-code]').forEach((b) => {
    if (!navigator.clipboard) return;
    b.hidden = false;
    b.addEventListener('click', async () => {
      const code = b.closest('.cb')?.querySelector('pre')?.innerText ?? '';
      try {
        await navigator.clipboard.writeText(code.replace(/\n$/, ''));
        b.textContent = 'Copied';
      } catch { b.textContent = 'Couldn’t copy'; }
      setTimeout(() => (b.textContent = 'Copy'), 1600);
    });
  });
});
