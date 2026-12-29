import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { orderedChildren, hasZones, zoneOf, iconOf, lookOn, ROOT, titleOf, type BoxNode } from '../core/model';
import { besideChild, isInside, isTop, pathTo, type Place } from '../core/ops';
import { Icon } from './Icon';
import { get, hide, lock, lockedAt, moveTo, patch, select, set, showPanel, toggleSelection, useEditor } from './store';

/** Уся сторінка переліком: видно, що в чому лежить, і легко взяти те, у що важко влучити на сторінці. */
export function TreePanel() {
  const { page, selected, extra, device } = useEditor();
  const [query, search] = useState('');
  const [renaming, rename] = useState<string | null>(null);
  const [multiple, multi] = useState(false);
  const previous = useRef(page);
  useEffect(() => {
    if (selected && !previous.current.nodes[selected]) multi(false);
    previous.current = page;
  }, [page, selected]);
  const around = selected ? pathTo(page, selected).slice(0, -1) : [];
  /** Секції спершу згорнуті: так видно всю сторінку й легко переставити. Групи всередині — розгорнуті. Тут ті, у кого навпаки. */
  const [flipped, setFlipped] = useState<ReadonlySet<string>>(new Set(around.slice(0, 1)));
  const filter = query.trim().toLocaleLowerCase();
  const matches = new Set(Object.keys(page.nodes).filter(id => filter && titleOf(page, id).toLocaleLowerCase().includes(filter)).flatMap(id => pathTo(page, id)));
  const isOpen = (id: string) => !!filter || isTop(page, id) === flipped.has(id);
  const turn = (ids: string[]) => setFlipped(now => { const next = new Set(now); for (const id of ids) if (!next.delete(id)) next.add(id); return next; });
  const [drop, setDrop] = useState<{ id: string; where: 'before' | 'after' | 'in' } | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const root = page.nodes[ROOT] as BoxNode;

  // Вибрали на сторінці — розгортаємо шлях до нього. Самі нічого не згортаємо, щоб рядки не стрибали під курсором.
  const shut = around.filter(id => !isOpen(id));
  useEffect(() => { if (shut.length) turn(shut); }, [selected]);
  useEffect(() => { if (selected) list.current?.querySelector(`[data-row="${selected}"]`)?.scrollIntoView({ block: 'nearest' }); }, [selected, flipped]);

  function grab(event: PointerEvent<HTMLElement>, id: string) {
    if (event.shiftKey || multiple || renaming || lockedAt(id) || event.button !== 0 || event.pointerType !== 'mouse') return;
    if (!(event.target as Element).closest('.row-name')) return;
    const row = event.currentTarget;
    const y = event.clientY;
    let moved = false;
    let over: typeof drop = null;
    const onMove = (next: globalThis.PointerEvent) => {
      if (!moved && Math.abs(next.clientY - y) < 5) return;
      if (!moved) { moved = true; row.setPointerCapture(next.pointerId); }
      over = null;
      for (const item of list.current!.querySelectorAll<HTMLElement>('[data-row]')) {
        const rect = item.getBoundingClientRect();
        if (next.clientY < rect.top || next.clientY > rect.bottom) continue;
        const to = item.dataset.row!;
        const now = get().page;
        if (isInside(now, to, id)) break;
        const part = (next.clientY - rect.top) / rect.height;
        const inner = now.nodes[to]!.kind === 'box' && !isTop(now, id);
        // Секції переставляють між собою, а елемент поміж секціями не лишиш.
        if (isTop(now, to) !== isTop(now, id) && !inner) break;
        over = { id: to, where: inner && (isTop(now, to) || (part > .3 && part < .7)) ? 'in' : part < .5 ? 'before' : 'after' };
        break;
      }
      setDrop(over);
    };
    const finish = (event: globalThis.PointerEvent) => {
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerup', finish);
      removeEventListener('pointercancel', finish);
      setDrop(null);
      if (event.type === 'pointercancel' || !moved || !over) return;
      const now = get().page;
      const node = now.nodes[over.id]!;
      const parent = pathTo(now, over.id).at(-2) ?? ROOT;
      const box = now.nodes[parent] as BoxNode;
      const place: Place = over.where === 'in'
        ? { parent: over.id, index: lookOn(node, device).reverse ? 0 : (node as BoxNode).children.length }
        : { ...besideChild(box, over.id, device, over.where === 'after'), zone: hasZones(box.look) ? zoneOf(box, node) : undefined };
      moveTo(id, place);
    };
    addEventListener('pointermove', onMove);
    addEventListener('pointerup', finish);
    addEventListener('pointercancel', finish);
  }

  const rows = (ids: string[], depth: number) => ids.map(id => {
    const node = page.nodes[id];
    if (!node || filter && !matches.has(id)) return null;
    const active = id === selected || extra.includes(id);
    const locked = !!lockedAt(id);
    const open = isOpen(id);
    const { hidden, reverse } = lookOn(node, device);
    const inner = node.kind === 'box' && node.children.length > 0;
    return (
      <li key={id}>
        <div className="row" data-row={id} data-top={depth === 0 || undefined} data-on={active || undefined} data-lock={locked || undefined} data-off={hidden || undefined} data-drop={drop?.id === id ? drop.where : undefined}
          style={{ paddingLeft: Math.min(depth * 14, 98) }} onPointerDown={event => grab(event, id)} onPointerEnter={() => set({ hover: id })} onPointerLeave={() => set({ hover: null })}>
          {inner ? <button type="button" className="twist" aria-expanded={open} disabled={!!filter} aria-label={open ? 'Згорнути' : 'Розгорнути'} onClick={() => turn([id])}><Icon name="open" size={14} /></button> : <span className="twist" />}
          {renaming === id ? <input autoFocus className="rename" aria-label="Назва елемента" defaultValue={titleOf(page, id)}
            onFocus={event => event.target.select()} onBlur={event => {
              const name = event.target.value.trim();
              if (name !== titleOf(page, id)) patch(id, { name: name || undefined });
              rename(null);
            }} onKeyDown={event => {
              event.stopPropagation();
              if (event.key === 'Enter') event.currentTarget.blur();
              if (event.key === 'Escape') { event.currentTarget.value = titleOf(page, id); event.currentTarget.blur(); }
            }} /> : <button type="button" className="row-name" aria-pressed={active} title={titleOf(page, id)}
              onClick={event => event.shiftKey || multiple ? toggleSelection(id) : select(id, 'panel')}
              onDoubleClick={() => !locked && rename(id)} onKeyDown={event => { if (event.key === 'F2' && !locked) rename(id); }}>
            <Icon name={multiple && active ? 'check' : node.component ? 'component' : node.kind === 'image' && iconOf(node) ? 'icon' : node.kind} size={16} /><span>{titleOf(page, id)}</span>
          </button>}
          <button type="button" className="row-tool touch-settings" aria-label="Налаштувати" title="Налаштувати" onClick={() => { select(id, 'panel'); showPanel('node'); }}><Icon name="tune" size={16} /></button>
          <button type="button" className="row-tool" data-lock="" aria-label={locked ? 'Розблокувати' : 'Заблокувати'} title={locked ? 'Розблокувати' : 'Заблокувати'} onClick={() => lock(id)}><Icon name={locked ? 'lock' : 'unlock'} size={16} /></button>
          <button type="button" className="row-tool" data-eye="" aria-label={hidden ? 'Показати' : 'Сховати'} title={hidden ? 'Показати' : `Сховати${device === 'phone' ? ' на телефоні' : ''}`}
            onClick={() => hide(id, !hidden)}><Icon name={hidden ? 'hidden' : 'eye'} size={16} /></button>
        </div>
        {inner && open && <ul>{rows(reverse ? orderedChildren(page, node).toReversed() : orderedChildren(page, node), depth + 1)}</ul>}
      </li>
    );
  });

  return <>
    <div className="tree-tools">
      <label className="search"><Icon name="search" size={16} /><input type="search" value={query} onChange={event => search(event.target.value)} placeholder="Знайти елемент" aria-label="Знайти елемент" /></label>
      <button type="button" title="Вибрати кілька елементів" aria-label="Вибрати кілька елементів" aria-pressed={multiple} onClick={() => {
        multi(!multiple); select(null, 'panel');
      }}><Icon name="out" size={18} /></button>
    </div>
    {(!root.children.length || filter && !matches.size) && <p className="lead">{filter ? 'Нічого не знайдено' : 'Тут з’явиться все, що ви додасте.'}</p>}
    {multiple && <p className="hint">Виберіть елементи однієї групи або секції.</p>}
    <ul className="tree" ref={list}>{rows(root.children, 0)}</ul>
    {!!root.children.length && <p className="hint tree-hint mouse-tip">Shift + клік для вибору кількох елементів. Подвійний клік змінює назву.</p>}
  </>;
}
