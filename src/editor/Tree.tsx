// Структура сторінки: що в чому лежить.

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { headerSpot, isOver, ordered, seen, type Device, type Item, type Page } from '../core/model.ts';
import { pathTo } from '../core/tree.ts';
import { titleOf } from './state.ts';
import { Icon, kindIcon } from './ui.tsx';

export function Tree({ page, device, selected, covered, onSelect }: { page: Page; device: Device; selected: string | null; covered: Record<string, string>; onSelect: (id: string) => void }) {
  const [opened, setOpened] = useState<Record<string, boolean>>({});
  const path = pathTo(page.items, selected).map((one) => one.id);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    list.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [selected]);

  const rows = (items: Item[], depth: number, parent?: Item): ReactNode =>
    items.map((one) => {
      // Шлях до вибраного розгорнутий завжди, решту людина відкриває сама.
      const open = opened[one.id] ?? path.includes(one.id);
      const place = parent?.role === 'header' ? headerSpot(parent, one) : seen(one, 'phone').place.onPhone;
      const away = one.content.off || (device === 'phone' && place === 'hide');
      return (
        <li key={one.id}>
          <div className="row" style={{ paddingLeft: 4 + depth * 14 }}>
            {one.children.length > 0 ? (
              <button type="button" className={`fold ${open ? 'fold-open' : ''}`} aria-label={`${open ? 'Згорнути' : 'Розгорнути'} «${titleOf(one)}»`} aria-expanded={open} onClick={() => setOpened({ ...opened, [one.id]: !open })}><Icon name="chevron" /></button>
            ) : (
              <span className="fold" />
            )}
            <button type="button" className={`row-name ${away ? 'row-away' : ''}`} aria-current={one.id === selected} onClick={() => onSelect(one.id)}>
              <Icon name={kindIcon(one.kind, one.place.mode)} />
              <span>{titleOf(one)}</span>
              {covered[one.id] && <em className="warn" title="Закриває текст"><Icon name="warn" /></em>}
              {one.list && <em>однакові</em>}
              {isOver(one, device) && !away && <em>поверх</em>}
              {away && <em>сховано</em>}
              {!away && device === 'phone' && place === 'menu' && <em>у меню</em>}
            </button>
          </div>
          {open && one.children.length > 0 && <ul>{rows(ordered(one, device), depth + 1, one)}</ul>}
        </li>
      );
    });

  if (!page.items.length) return <p className="hint">Тут з’являться блоки сторінки й усе, що в них лежить.</p>;
  return <ul ref={list} className="tree-list">{rows(page.items, 0)}</ul>;
}
