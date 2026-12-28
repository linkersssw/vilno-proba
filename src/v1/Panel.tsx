import { useEffect, useRef, type ReactNode } from 'react';
import type { Spot } from './App';
import { Icon, type IconName } from './Icon';
import { blockName, FOOTER, HEADER, type ContactsBlock, type Draft, type Offer, type PageBlock } from './types';

interface Props {
  draft: Draft;
  spot: Spot;
  go: (block: string, field?: string) => void;
  change: (next: Draft) => void;
  reset: () => void;
}

/** Уся сторінка одним переліком. Вибраний блок розгортається на місці, тому кнопка «назад» не потрібна. */
export function Panel({ draft, spot, go, change, reset }: Props) {
  const panel = useRef<HTMLElement>(null);
  const { content, offers } = draft;

  // Натиснули на сторінці — курсор одразу в потрібному полі.
  useEffect(() => {
    if (spot.from !== 'page') return;
    const input = spot.field && panel.current?.querySelector<HTMLElement>(`[data-input="${spot.field}"]`);
    if (input) {
      input.focus({ preventScroll: true });
      input.scrollIntoView({ block: 'center' });
    } else {
      panel.current?.querySelector(`[data-row="${spot.block}"]`)?.scrollIntoView({ block: 'start' });
    }
  }, [spot]);

  const setContent = (next: Partial<Draft['content']>) => change({ ...draft, content: { ...content, ...next } });
  const setBlock = (next: PageBlock) => setContent({ blocks: content.blocks.map(item => (item.id === next.id ? next : item)) });
  const setOffers = (next: Offer[]) => change({ ...draft, offers: next });

  function input(name: string, label: string, value: string, set: (value: string) => void, more: Partial<FieldProps> = {}) {
    return <Field key={name} name={name} label={label} value={value} onChange={set} onFocus={() => { if (spot.field !== name) go(spot.block, name); }} {...more} />;
  }

  function row(id: string, icon: IconName, title: string, about: string, fields: () => ReactNode) {
    const open = spot.block === id;
    return (
      <li key={id} data-row={id} className={open ? 'row is-open' : 'row'}>
        <button type="button" className="row-head" aria-expanded={open} onClick={() => go(open ? '' : id)}>
          <Icon name={icon} />
          <span className="row-title">{title}{!open && about && <small>{about}</small>}</span>
          <Icon name="open" size={18} />
        </button>
        {open && <div className="row-fields">{fields()}</div>}
      </li>
    );
  }

  return (
    <aside className="panel" ref={panel} aria-label="Блоки сторінки">
      <ul className="rows">
        {row(HEADER, 'header', 'Шапка', content.name, () => <>
          {input('name', 'Ім’я або назва', content.name, name => setContent({ name }))}
          {input('tagline', 'Коротко про себе', content.tagline, tagline => setContent({ tagline }), { lines: 2 })}
        </>)}
        {content.blocks.map(block => row(block.id, block.type, blockName(block), summary(block, offers), () => <>
          {input(`${block.id}.title`, 'Заголовок', block.title, title => setBlock({ ...block, title }), { hint: 'Можна й без заголовка' })}
          {fieldsOf(block)}
        </>))}
        {row(FOOTER, 'footer', 'Низ сторінки', content.footer, () =>
          input('footer', 'Текст унизу', content.footer, footer => setContent({ footer }), { lines: 2 }))}
      </ul>
      <p className="sandbox">Це пісочниця: усе лежить лише у вашому браузері. <button type="button" className="link" onClick={reset}>Повернути початковий приклад</button></p>
    </aside>
  );

  function fieldsOf(block: PageBlock) {
    switch (block.type) {
      case 'about':
        return input(`${block.id}.text`, 'Текст', block.text, text => setBlock({ ...block, text }), { lines: 6 });
      case 'services':
        return servicesFields();
      case 'contacts':
        return contactsFields(block);
    }
  }

  function servicesFields() {
    const set = (index: number, next: Partial<Offer>) => setOffers(offers.map((offer, i) => (i === index ? { ...offer, ...next } : offer)));
    return <>
      {offers.map((offer, i) => (
        <fieldset key={offer.id} className="item">
          <legend>{offer.title.trim() || 'Нова послуга'}</legend>
          {input(`offers.${i}.title`, 'Назва', offer.title, title => set(i, { title }))}
          <div className="pair">
            {input(`offers.${i}.price`, 'Ціна, грн', number(offer.price), value => set(i, { price: parse(value) }), { digits: true })}
            {input(`offers.${i}.duration`, 'Хвилин', number(offer.durationMinutes), value => set(i, { durationMinutes: parse(value) }), { digits: true })}
          </div>
          <div className="item-end">
            <label className="check"><input type="checkbox" checked={offer.isStartingPrice} onChange={event => set(i, { isStartingPrice: event.target.checked })} />Ціна «від»</label>
            <button type="button" className="link is-danger" onClick={() => setOffers(offers.filter(item => item !== offer))}>Прибрати</button>
          </div>
        </fieldset>
      ))}
      <button type="button" className="add" onClick={() => setOffers([...offers, { id: crypto.randomUUID(), title: '', price: null, isStartingPrice: false, durationMinutes: null }])}>
        <Icon name="plus" size={18} />Додати послугу
      </button>
    </>;
  }

  function contactsFields(block: ContactsBlock) {
    const setLinks = (links: ContactsBlock['links']) => setBlock({ ...block, links });
    return <>
      {input(`${block.id}.phone`, 'Телефон', block.phone, phone => setBlock({ ...block, phone }))}
      {input(`${block.id}.email`, 'Пошта', block.email, email => setBlock({ ...block, email }))}
      {block.links.map((link, i) => (
        <fieldset key={i} className="item">
          <legend>{link.title.trim() || 'Нове посилання'}</legend>
          {input(`${block.id}.links.${i}.title`, 'Напис на кнопці', link.title, title => setLinks(block.links.map((item, at) => (at === i ? { ...item, title } : item))))}
          {input(`${block.id}.links.${i}.url`, 'Адреса', link.url, url => setLinks(block.links.map((item, at) => (at === i ? { ...item, url } : item))))}
          <div className="item-end">
            <button type="button" className="link is-danger" onClick={() => setLinks(block.links.filter((_, at) => at !== i))}>Прибрати</button>
          </div>
        </fieldset>
      ))}
      <button type="button" className="add" onClick={() => setLinks([...block.links, { title: '', url: 'https://' }])}>
        <Icon name="plus" size={18} />Додати посилання
      </button>
    </>;
  }
}

const number = (value: number | null) => (value === null ? '' : String(value));
const parse = (value: string) => (value === '' ? null : Number(value));

function summary(block: PageBlock, offers: Offer[]) {
  switch (block.type) {
    case 'about':
      return block.text.trim() || 'Ще порожньо';
    case 'services':
      return offers.map(offer => offer.title.trim()).filter(Boolean).join(', ') || 'Ще порожньо';
    case 'contacts':
      return [block.phone, block.email, ...block.links.map(link => link.title)].filter(text => text.trim()).join(', ') || 'Ще порожньо';
  }
}

interface FieldProps {
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  onFocus: () => void;
  hint?: string;
  lines?: number;
  digits?: boolean;
}

function Field({ name, label, value, onChange, onFocus, hint, lines, digits }: FieldProps) {
  const id = `in-${name}`;
  const same = { id, value, onFocus, 'data-input': name, 'aria-describedby': hint ? `${id}-hint` : undefined };
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {lines
        ? <textarea {...same} rows={lines} onChange={event => onChange(event.target.value)} />
        : <input {...same} type="text" autoComplete="off" inputMode={digits ? 'numeric' : undefined} maxLength={digits ? 6 : undefined}
            onChange={event => onChange(digits ? event.target.value.replace(/\D/g, '') : event.target.value)} />}
      {hint && <p id={`${id}-hint`} className="hint">{hint}</p>}
    </div>
  );
}
