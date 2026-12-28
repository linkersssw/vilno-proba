/** Цей самий модуль потрапляє у готовий HTML без збирача та залежностей. */
export function slider(root, initial = 0, onFrame) {
  const frames = [...root.querySelectorAll('.frame')];
  const count = frames.length;
  const dots = [...root.querySelectorAll('.dots i')];
  const counter = root.querySelector('.counter');
  const toggle = root.querySelector('.play');
  const delay = Number(root.dataset.seconds) * 1000;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const events = new AbortController();
  const listen = (type, handler) => root.addEventListener(type, handler, { signal: events.signal });
  let current = initial;
  let timer;
  let start;
  let swiped = false;

  function play(enabled) {
    clearInterval(timer);
    if (!toggle) return;
    toggle.setAttribute('aria-label', enabled ? 'Пауза' : 'Продовжити показ');
    toggle.dataset.playing = String(enabled);
    root.querySelector('.frames').setAttribute('aria-live', enabled ? 'off' : 'polite');
    timer = enabled ? setInterval(() => {
      if (!document.hidden && root.getClientRects().length) show(current + 1, true);
    }, delay) : undefined;
  }

  function render() {
    frames.forEach((frame, i) => frame.setAttribute('aria-hidden', String(i !== current)));
    dots.forEach((dot, i) => dot.classList.toggle('active', i === current));
    if (counter) counter.textContent = (current + 1) + ' / ' + count;
  }

  function show(next, automatic = false) {
    const index = (next + count) % count;
    if (index === current) return;
    if (!automatic) play(false);
    const from = frames[current];
    const to = frames[index];
    const direction = next > current ? 1 : -1;
    const above = index > current;
    current = index;
    render();
    if (!reduced.matches) {
      const scale = getComputedStyle(from).scale;
      for (const frame of frames) for (const animation of frame.getAnimations()) animation.cancel();
      const ease = { duration: 520, easing: 'cubic-bezier(.22,.7,.2,1)' };
      if (root.dataset.effect === 'slide') {
        from.animate({ opacity: [1, 1], translate: ['0%', -direction * 100 + '%'] }, ease);
        to.animate({ translate: [direction * 100 + '%', '0%'] }, ease);
      } else {
        // Нижнє фото лишається непрозорим, поки верхнє плавно зникає або з'являється.
        from.animate({ opacity: [1, above ? 1 : 0], scale: [scale, scale] }, ease);
        if (above) to.animate({ opacity: [0, 1] }, ease);
        if (root.dataset.effect === 'zoom') to.animate({ scale: [1, 1.09] }, { duration: delay || 2400, fill: 'forwards' });
      }
    }
    onFrame?.(current);
  }

  listen('click', event => {
    if (swiped && event.detail) {
      swiped = false;
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    const button = event.target.closest('button');
    if (!button) return;
    if (button === toggle) play(!timer);
    else show(current + Number(button.dataset.step));
  });
  listen('keydown', event => {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    show(current + (event.key === 'ArrowLeft' ? -1 : 1));
  });
  listen('focusin', event => {
    if (event.target !== toggle) play(false);
  });
  listen('pointerdown', event => {
    swiped = false;
    start = null;
    if (!event.isPrimary || event.button || event.target.closest('button')) return;
    start = event;
    event.target.setPointerCapture(event.pointerId);
  });
  listen('pointercancel', () => { start = null; });
  listen('pointerup', event => {
    if (!start || event.pointerId !== start.pointerId) return;
    const dx = event.clientX - start.clientX;
    const dy = event.clientY - start.clientY;
    start = null;
    if (Math.abs(dx) < 30 || Math.abs(dx) < Math.abs(dy)) return;
    swiped = true;
    show(current + (dx < 0 ? 1 : -1));
  });
  render();
  play(!!delay && !reduced.matches && !onFrame);
  return {
    show,
    destroy() {
      events.abort();
      clearInterval(timer);
      for (const frame of frames) for (const animation of frame.getAnimations()) animation.cancel();
    }
  };
}
