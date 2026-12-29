import { useState, type PointerEvent } from 'react';
import { box, elements, ROOT, titleOf, type ElementKind, type Tree } from '../core/model';
import { layouts, sections } from '../core/presets';
import { startDrag } from './drag';
import { Icon } from './Icon';
import { add, addKind, forgetComponent, library, placeForNew, set, useEditor } from './store';

const ready = sections.map(item => ({ ...item, look: item.make() }));

export function AddPanel() {
  const [filter, search] = useState('');
  const saved = library();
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
  const visible = ready.filter(item => item.name.toLocaleLowerCase().includes(filter.trim().toLocaleLowerCase()));
  return <>
    <div className="jump">
      {['Елементи', 'Макети', 'Блоки'].map((name, i) => <button type="button" key={name} onClick={event => {
        const body = event.currentTarget.closest('.panel-body')!;
        const target = body.querySelector<HTMLElement>(['.destination', '#ready', '#blocks'][i]!)!;
        body.scrollTo(0, i ? target.offsetTop - 58 : 0);
      }}>{name}</button>)}
    </div>
    <p className="lead destination"><Icon name="down" size={17} />{target ? <>На місце жовтої риски <button type="button" className="link" onClick={() => set({ target: null })}>Скасувати</button></> : <span title={destination}>{destination}</span>}</p>
    <div className="items is-basic">
      {(Object.keys(elements) as ElementKind[]).map(kind => (
        <button type="button" key={kind} title={elements[kind].hint} {...show(false)} onPointerDown={event => grab(event, elements[kind].make(), false)} onClick={() => addKind(kind)}>
          <Icon name={kind} size={32} />{elements[kind].name}
        </button>
      ))}
    </div>
    {!!saved.length && <>
      <h3>Мої блоки</h3>
      <div className="saved-blocks">{saved.map(({ tree, name, section }) =>
        <div key={tree.node.component}>
          <button type="button" {...show(section)} onPointerDown={event => grab(event, tree, section)} onClick={() => add(tree, spot(section))}><Icon name="component" size={17} />{name}</button>
          <button type="button" aria-label={'Прибрати з бібліотеки ' + name} onClick={() => {
            if (confirm('Прибрати блок з бібліотеки? Копії на сторінках залишаться.')) forgetComponent(tree.node.component!);
          }}><Icon name="trash" size={16} /></button>
        </div>)}</div>
    </>}
    <h3 id="ready">Макети</h3>
    <div className="items layouts">
      {layouts.map(({ name, look }) => {
        const tree = box(look);
        tree.node.name = name;
        return <button type="button" key={name} {...show(true)} onPointerDown={event => grab(event, tree, true)} onClick={() => add(tree, spot(true))}>
          <span className="diagram" data-layout={look.layout} style={{ gridTemplateColumns: (look.cols ?? [1, 1, 1]).map(n => n + 'fr').join(' ') }} aria-hidden="true">
            {Array.from({ length: look.layout === 'grid' ? 6 : look.cols?.length ?? 3 }, (_, i) => <i key={i} />)}
          </span>{name}
        </button>;
      })}
    </div>
    <h3 id="blocks">Готові блоки<span>{visible.length}</span></h3>
    <label className="search"><Icon name="search" size={16} /><input type="search" aria-label="Знайти блок" placeholder="Знайти блок" value={filter} onChange={event => search(event.target.value)} /></label>
    {!visible.length && <p className="hint">Немає такого блоку. Спробуйте іншу назву.</p>}
    <div className="items is-wide">
      {visible.map(({ name, make, look, header }) => (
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
  if (layout === 'columns') return <span className="mini-box" style={{ gridTemplateColumns: cols.map(col => col + 'fr').join(' ') }}>
    {(cols.length === 3 ? ['start', 'center', 'end'] : ['start', 'end']).map(zone =>
      <span className="mini-box" key={zone}>{children.filter(child => (child.node.look.zone ?? 'start') === zone).map((child, i) => <Part key={i} tree={child} />)}</span>)}
  </span>;
  return (
    <span className="mini-box" data-layout={layout} data-border={border || undefined} data-align={align} style={layout === 'grid' ? { gridTemplateColumns: cols.map(col => `${col}fr`).join(' ') } : undefined}>
      {children.map((child, i) => <Part key={i} tree={child} />)}
    </span>
  );
}
