import type { PointerEvent } from 'react';
import { elements, ROOT, titleOf, type ElementKind, type Tree } from '../core/model';
import { sections } from '../core/presets';
import { startDrag } from './drag';
import { Icon } from './Icon';
import { add, addKind, placeForNew, set, useEditor } from './store';

const ready = sections.map(item => ({ ...item, look: item.make() }));

export function AddPanel() {
  const { page, target, selected } = useEditor();
  const place = placeForNew(false);
  /** Шапці місце вгорі сторінки, хоч що вибрано. Якщо місце показали самі, слухаємо людину. */
  const spot = (section: boolean, header = false) => (header && !target ? { parent: ROOT, index: 0 } : placeForNew(section));
  const inside = 'parent' in place && selected === place.parent;
  const destination = !selected || selected === ROOT ? 'У кінець сторінки' : `${inside ? 'Усередину' : 'Після'} «${titleOf(page, selected)}»`;
  const grab = (event: PointerEvent, tree: Tree, section: boolean) => {
    // Пальцем панель гортають, тому тягнути з неї можна лише мишкою. Натискання працює всюди.
    if (event.pointerType === 'mouse') startDrag(event.nativeEvent, { tree, section });
  };
  // Навели — на сторінці жовта риска там, куди воно ляже від натискання.
  const show = (section: boolean, header = false) => ({
    onPointerEnter: () => set({ hint: spot(section, header) }), onFocus: () => set({ hint: spot(section, header) }),
    onPointerLeave: () => set({ hint: null }), onBlur: () => set({ hint: null }),
  });
  return <>
    <p className="lead destination"><Icon name="down" size={17} />{target ? <>На місце жовтої риски <button type="button" className="link" onClick={() => set({ target: null })}>Скасувати</button></> : <span title={destination}>{destination}</span>}</p>
    <div className="items is-basic">
      {(Object.keys(elements) as ElementKind[]).map(kind => (
        <button type="button" key={kind} title={elements[kind].hint} {...show(false)} onPointerDown={event => grab(event, elements[kind].make(), false)} onClick={() => addKind(kind)}>
          <Icon name={kind} size={32} />{elements[kind].name}
        </button>
      ))}
    </div>
    <h3 id="ready">Готові секції</h3>
    <div className="items is-wide">
      {ready.map(({ name, make, look, header }) => (
        <button type="button" key={name} {...show(true, header)} onPointerDown={event => grab(event, make(), true)} onClick={() => add(make(), spot(true, header))}><Mini tree={look} />{name}</button>
      ))}
    </div>
  </>;
}

/** Схема секції. Малюється з неї самої, тому завжди на неї схожа. */
function Mini({ tree }: { tree: Tree }) {
  return <span className="mini" data-tone={tree.node.look.tone} aria-hidden="true">{tree.children.length ? <Part tree={tree} /> : <Icon name="plus" size={24} />}</span>;
}
function Part({ tree: { node, children } }: { tree: Tree }) {
  if (node.kind !== 'box') return <i data-kind={node.kind} data-role={node.kind === 'text' ? node.role : undefined} data-small={(node.kind === 'image' && (typeof node.look.size === 'string' || node.src.startsWith('icon:'))) || undefined} />;
  const { layout = 'column', cols = [1], border, align } = node.look;
  return (
    <span className="mini-box" data-layout={layout} data-border={border || undefined} data-align={align} style={layout === 'grid' ? { gridTemplateColumns: cols.map(col => `${col}fr`).join(' ') } : undefined}>
      {children.map((child, i) => <Part key={i} tree={child} />)}
    </span>
  );
}
