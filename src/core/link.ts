// Куди веде посилання: блок на сторінці або адреса назовні, яку людина вписала як звикла.

import type { Content } from './model.ts';

export interface Address {
  href: string;
  /** Що станеться після натискання, словами для людини. */
  says: string;
}

/** Упізнає телефон, пошту, нік у Telegram чи сайт. Незрозуміле й небезпечне (javascript: тощо) посиланням не стає. */
export function readLink(text: string): Address | null {
  const value = text.trim().replace(/^(tel|mailto):/i, '');
  if (/^[+(]?\d[\d\s()+-]{4,}$/.test(value)) return { href: `tel:${value.replace(/[^\d+]/g, '')}`, says: `Подзвонить на ${value}` };
  if (/^[^\s@/:]+@[^\s@/:]+\.[^\s@/:]+$/.test(value)) return { href: `mailto:${value}`, says: `Напише листа на ${value}` };
  if (/^@\w{4,}$/.test(value)) return { href: `https://t.me/${value.slice(1)}`, says: `Відкриє ${value} у Telegram` };
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(value) ? value : `https://${value}`);
    if (!/^https?:$/.test(url.protocol) || !/\.[a-z][a-z\d-]+$/i.test(url.hostname)) return null;
    return { href: url.href, says: `Відкриє сайт ${value.replace(/^https?:\/\//i, '').split(/[/?#]/)[0]}` };
  } catch {
    return null;
  }
}

export interface Link {
  href: string;
  to?: string;
  newTab: boolean;
}

export function linkOf({ to, href }: Content): Link | null {
  if (to) return { href: `#${to}`, to, newTab: false };
  const address = href ? readLink(href) : null;
  return address && { href: address.href, newTab: address.href.startsWith('http') };
}
