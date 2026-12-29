/** Однакова поведінка в рамці редактора й у завантаженій сторінці. */
export function mobileMenu(button, editing = false) {
  const doc = button.ownerDocument;
  const row = button.parentElement;
  const events = new AbortController();
  const signal = events.signal;
  function show(open) {
    button.setAttribute('aria-expanded', String(open));
    button.setAttribute('aria-label', open ? 'Закрити меню' : 'Відкрити меню');
  }
  button.addEventListener('click', () => show(button.getAttribute('aria-expanded') !== 'true'), { signal });
  doc.addEventListener('click', event => {
    if (!row.contains(event.target) || (!editing && event.target.closest('a'))) show(false);
  }, { signal });
  doc.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !button.getClientRects().length || button.getAttribute('aria-expanded') !== 'true') return;
    event.stopImmediatePropagation();
    show(false);
    button.focus();
  }, { signal, capture: true });
  if (!editing) doc.addEventListener('focusin', event => {
    if (!row.contains(event.target)) show(false);
  }, { signal });
  return { show, destroy: () => events.abort() };
}
