import type { PointerEvent } from 'react';
import { elements, type Kind, type Tree } from '../core/model';
import { sections } from '../core/presets';
import { startDrag } from './drag';
import { Icon } from './Icon';
import { add, addKind, placeForNew, set, useEditor } from './store';

const ready = sections.map(item => ({ ...item, look: item.make() }));

export function AddPanel() {
  const { target, selected } = useEditor();
  const grab = (event: PointerEvent, tree: Tree, section: boolean) => {
    // Пальцем панель гортають, тому тягнути з неї можна лише мишкою. Натискання працює всюди.
    if (event.pointerType === 'mouse') startDrag(event.nativeEvent, { tree, section });
  };
  // Навели — на сторінці жовта риска там, куди воно ляже від натискання.
  const show = (section: boolean) => ({
    onPointerEnter: () => set({ hint: placeForNew(section) }), onFocus: () => set({ hint: placeForNew(section) }),
    onPointerLeave: () => set({ hint: null }), onBlur: () => set({ hint: null }),
  });
  return <>
    <h2>Додати</h2>
    <p className="lead">{target ? <>Стане туди, де жовта риска. <button type="button" className="link" onClick={() => set({ target: null })}>Скасувати</button></> : selected ? 'Натисніть, щоб додати після вибраного, або перетягніть.' : 'Натисніть, щоб додати в кінець, або перетягніть.'}</p>
    <h3>Елементи</h3>
    <div className="items">
      {(Object.keys(elements) as Kind[]).map(kind => (
        <button type="button" key={kind} title={elements[kind].hint} {...show(false)} onPointerDown={event => grab(event, elements[kind].make(), false)} onClick={() => addKind(kind)}>
          <Icon name={kind} size={22} />{elements[kind].name}
        </button>
      ))}
    </div>
    <h3 id="ready">Готові секції</h3>
    <p className="lead">Складені з тих самих елементів. Потім змінюйте як завгодно.</p>
    <div className="items is-wide">
      {ready.map(({ name, make, look }) => (
        <button type="button" key={name} {...show(true)} onPointerDown={event => grab(event, make(), true)} onClick={() => add(make(), placeForNew(true))}><Mini tree={look} />{name}</button>
      ))}
    </div>
  </>;
}

/** Схема секції. Малюється з неї самої, тому завжди на неї схожа. */
function Mini({ tree }: { tree: Tree }) {
  return <span className="mini" data-tone={tree.node.look.tone} aria-hidden="true"><Part tree={tree} /></span>;
}
function Part({ tree: { node, children } }: { tree: Tree }) {
  if (node.kind !== 'box') return <i data-kind={node.kind} data-role={node.kind === 'text' ? node.role : undefined} />;
  const { layout = 'column', cols = [1], border, align } = node.look;
  return (
    <span className="mini-box" data-layout={layout} data-border={border || undefined} data-align={align} style={layout === 'grid' ? { gridTemplateColumns: cols.map(col => `${col}fr`).join(' ') } : undefined}>
      {children.map((child, i) => <Part key={i} tree={child} />)}
    </span>
  );
}
