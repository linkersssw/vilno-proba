import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { iconOf, lookOn, ROOT, titleOf, type BoxNode } from '../core/model';
import { besideChild, isInside, isTop, pathTo, type Place } from '../core/ops';
import { Icon } from './Icon';
import { get, hide, moveTo, select, set, useEditor } from './store';

/** Уся сторінка переліком: видно, що в чому лежить, і легко взяти те, у що важко влучити на сторінці. */
export function TreePanel() {
  const { page, selected, device } = useEditor();
  const around = selected ? pathTo(page, selected).slice(0, -1) : [];
  /** Секції спершу згорнуті: так видно всю сторінку й легко переставити. Групи всередині — розгорнуті. Тут ті, у кого навпаки. */
  const [flipped, setFlipped] = useState<ReadonlySet<string>>(new Set(around.slice(0, 1)));
  const isOpen = (id: string) => isTop(page, id) === flipped.has(id);
  const turn = (ids: string[]) => setFlipped(now => { const next = new Set(now); for (const id of ids) if (!next.delete(id)) next.add(id); return next; });
  const [drop, setDrop] = useState<{ id: string; where: 'before' | 'after' | 'in' } | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const root = page.nodes[ROOT] as BoxNode;

  // Вибрали на сторінці — розгортаємо шлях до нього. Самі нічого не згортаємо, щоб рядки не стрибали під курсором.
  const shut = around.filter(id => !isOpen(id));
  useEffect(() => { if (shut.length) turn(shut); }, [selected]);
  useEffect(() => { if (selected) list.current?.querySelector(`[data-row="${selected}"]`)?.scrollIntoView({ block: 'nearest' }); }, [selected, flipped]);

  function grab(event: PointerEvent<HTMLElement>, id: string) {
    if (event.button !== 0 || event.pointerType !== 'mouse') return;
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
    const finish = () => {
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerup', finish);
      removeEventListener('pointercancel', finish);
      setDrop(null);
      if (!moved || !over) return;
      const now = get().page;
      const node = now.nodes[over.id]!;
      const parent = pathTo(now, over.id).at(-2) ?? ROOT;
      const box = now.nodes[parent] as BoxNode;
      const place: Place = over.where === 'in'
        ? { parent: over.id, index: lookOn(node, device).reverse ? 0 : (node as BoxNode).children.length }
        : besideChild(box, over.id, device, over.where === 'after');
      moveTo(id, place);
    };
    addEventListener('pointermove', onMove);
    addEventListener('pointerup', finish);
    addEventListener('pointercancel', finish);
  }

  const rows = (ids: string[], depth: number) => ids.map(id => {
    const node = page.nodes[id];
    if (!node) return null;
    const open = isOpen(id);
    const { hidden, reverse } = lookOn(node, device);
    const inner = node.kind === 'box' && node.children.length > 0;
    return (
      <li key={id}>
        <div className="row" data-row={id} data-top={depth === 0 || undefined} data-on={id === selected || undefined} data-off={hidden || undefined} data-drop={drop?.id === id ? drop.where : undefined}
          style={{ paddingLeft: Math.min(depth * 14, 98) }} onPointerDown={event => grab(event, id)} onPointerEnter={() => set({ hover: id })} onPointerLeave={() => set({ hover: null })}>
          {inner ? <button type="button" className="twist" aria-expanded={open} aria-label={open ? 'Згорнути' : 'Розгорнути'} onClick={() => turn([id])}><Icon name="open" size={14} /></button> : <span className="twist" />}
          <button type="button" className="row-name" aria-current={id === selected || undefined} onClick={() => select(id, 'panel')} onDoubleClick={() => set({ panel: 'node' })}><Icon name={node.kind === 'image' && iconOf(node) ? 'icon' : node.kind} size={16} /><span>{titleOf(page, id)}</span></button>
          <button type="button" className="row-tool" aria-label="Налаштувати" title="Налаштувати" onClick={() => { select(id, 'panel'); set({ panel: 'node' }); }}><Icon name="tune" size={16} /></button>
          <button type="button" className="row-tool" data-eye="" aria-label={hidden ? 'Показати' : 'Сховати'} title={hidden ? 'Показати' : `Сховати${device === 'phone' ? ' на телефоні' : ''}`}
            onClick={() => hide(id, !hidden)}><Icon name={hidden ? 'hidden' : 'eye'} size={16} /></button>
        </div>
        {inner && open && <ul>{rows(reverse ? node.children.toReversed() : node.children, depth + 1)}</ul>}
      </li>
    );
  });

  return <>
    <p className="lead">{root.children.length ? <><span className="mouse-tip">Перетягніть рядок, щоб змінити порядок.</span><span className="touch-tip">Виберіть рядок і пересуньте його стрілками.</span></> : 'Тут з’явиться все, що ви додасте.'}</p>
    <ul className="tree" ref={list}>{rows(root.children, 0)}</ul>
  </>;
}
