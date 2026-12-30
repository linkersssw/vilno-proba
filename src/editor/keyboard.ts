// Екранна клавіатура закриває половину телефона, а сторінка про це не знає: її висота лишається старою.
// Тому міряємо видиму частину самі й тримаємо редактор рівно в ній.

import { useEffect } from 'react';

const TYPING = 'textarea, select, input:not([type="file"])';

/** Панель стала нижчою, і поле могло сховатися в ній. Гортаємо лише панель: scrollIntoView у Safari зсуває ще й сторінку. */
function showField(): void {
  const field = document.activeElement?.getBoundingClientRect();
  const body = document.activeElement?.closest('.sheet-body');
  if (!field || !body) return;
  const room = body.getBoundingClientRect();
  if (field.bottom > room.bottom) body.scrollTop += Math.min(field.bottom - room.bottom + 8, field.top - room.top);
  else if (field.top < room.top) body.scrollTop -= room.top - field.top + 8;
}

export function useKeyboardRoom(): void {
  useEffect(() => {
    const seen = window.visualViewport;
    if (!seen) return;
    const root = document.documentElement;
    let rest = seen.height;
    let height = 0;

    const update = () => {
      // Сторінку збільшили двома пальцями: це не клавіатура.
      if (seen.scale > 1.05) return;
      const typing = document.activeElement?.matches(TYPING) ?? false;
      if (!typing) rest = seen.height;
      const open = typing && rest - seen.height > 120;
      root.toggleAttribute('data-keyboard', open);
      if (open) {
        root.style.setProperty('--seen-top', `${seen.offsetTop}px`);
        root.style.setProperty('--seen-height', `${seen.height}px`);
        if (seen.height !== height) requestAnimationFrame(showField);
        height = seen.height;
      } else {
        height = 0;
        root.style.removeProperty('--seen-top');
        root.style.removeProperty('--seen-height');
        // Safari інколи лишає сторінку зсунутою після клавіатури.
        if (!typing && window.scrollY) window.scrollTo(0, 0);
      }
    };
    const later = () => setTimeout(update, 60);

    seen.addEventListener('resize', update);
    seen.addEventListener('scroll', update);
    document.addEventListener('focusout', later);
    return () => {
      seen.removeEventListener('resize', update);
      seen.removeEventListener('scroll', update);
      document.removeEventListener('focusout', later);
    };
  }, []);
}
