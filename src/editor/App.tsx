import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { duplicate, find, insert, moveIn, moveOut, parentOf, pathTo, remove, setPlace, shift, type Spot } from '../core/actions.ts';
import { fresh, headerSpot, isOver, KIND_NAME, ordered, type Device, type Item, type Kind, type Page } from '../core/model.ts';
import { samplePage } from '../core/sample.ts';
import { Site } from '../core/Site.tsx';
import { Canvas, type PanelDrag, type View } from './Canvas.tsx';
import { Inspector, SitePanel } from './Inspector.tsx';
import { titleOf, useEditor } from './state.ts';
import { Icon, kindIcon, type IconName } from './ui.tsx';

type Task = 'moved' | 'deep' | 'over' | 'resized' | 'phone' | 'site';
type Sheet = 'add' | 'tree' | 'tune' | null;

const TASKS: { id: Task; title: string; how: string }[] = [
  { id: 'deep', title: 'Зайди всередину', how: 'Клацай на ціну: щоразу на рівень глибше. Двічі швидко — одразу до неї. Esc повертає назад.' },
  { id: 'moved', title: 'Перетягни щось', how: 'Вибери фото в картці й понеси в сусідню. Синя лінія показує, куди воно стане.' },
  { id: 'resized', title: 'Зміни ширину картки', how: 'Вибери картку й потягни за її правий край.' },
  { id: 'over', title: 'Посунь те, що «Поверх»', how: 'Вибери свічку або наліпку в першому екрані й потягни.' },
  { id: 'phone', title: 'Глянь на телефон', how: 'Угорі натисни «Поруч»: видно обидва одразу.' },
  { id: 'site', title: 'Перефарбуй сайт', how: 'Вибери інші кольори нижче.' },
];

const phoneWidth = '(max-width: 860px)';

export function App() {
  const editor = useEditor();
  const { page, selected, commit, select, undo, redo } = editor;
  const [view, setView] = useState<View>(() => (matchMedia(phoneWidth).matches ? 'phone' : 'desktop'));
  const [active, setActive] = useState<Device>('desktop');
  const [preview, setPreview] = useState(false);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [panelDrag, setPanelDrag] = useState<PanelDrag | null>(null);
  const [covered, setCovered] = useState<Record<string, string>>({});
  const [done, setDone] = useState<Task[]>([]);

  const device: Device = view === 'both' ? active : view;
  const item = find(page, selected);
  const path = pathTo(page.items, selected);

  const finish = useCallback((task: Task) => setDone((old) => (old.includes(task) ? old : [...old, task])), []);
  const reportCovered = useCallback((next: Record<string, string>) => {
    setCovered((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
  }, []);
  const endPanelDrag = useCallback(() => setPanelDrag(null), []);

  useEffect(() => {
    if (path.length >= 4) finish('deep');
  }, [path.length, finish]);

  const show = (next: View) => {
    setView(next);
    if (next === 'both') setActive('phone');
    if (next !== 'desktop') finish('phone');
  };

  /** Без перетягування: усередину вибраного контейнера або одразу після вибраного елемента. */
  const add = (kind: Kind) => {
    const one = fresh(kind);
    let spot: Spot = { type: 'in', parentId: null, beforeId: null };
    if (item?.kind === 'box') spot = { type: 'in', parentId: item.id, beforeId: null };
    else if (item) {
      const parent = parentOf(page, item.id)!;
      spot = { type: 'in', parentId: parent.id, beforeId: parent.children[parent.children.indexOf(item) + 1]?.id ?? null };
    }
    commit(insert(page, one, spot), { select: one.id });
    setSheet(null);
  };

  const addBlock = () => {
    const block: Item = { ...fresh('box'), name: 'Новий блок' };
    block.place = { ...block.place, pad: 5 };
    block.look = { ...block.look, corners: 'none' };
    const at = page.items.findIndex((one) => one.id === path[0]?.id);
    commit(insert(page, block, { type: 'in', parentId: null, beforeId: at === -1 ? null : (page.items[at + 1]?.id ?? null) }), { select: block.id });
    setSheet(null);
  };

  const actions: { name: string; icon: IconName; keys: string; off?: boolean; run: () => void }[] = item
    ? [
        { name: 'Раніше', icon: 'up', keys: 'Alt+↑', run: () => commit(shift(page, item.id, -1, device)), off: shift(page, item.id, -1, device) === page },
        { name: 'Далі', icon: 'down', keys: 'Alt+↓', run: () => commit(shift(page, item.id, 1, device)), off: shift(page, item.id, 1, device) === page },
        { name: 'Винести з контейнера', icon: 'out', keys: 'Alt+←', run: () => commit(moveOut(page, item.id)), off: device === 'phone' || path.length < 2 },
        { name: 'Занести в сусідній контейнер', icon: 'into', keys: 'Alt+→', run: () => commit(moveIn(page, item.id)), off: device === 'phone' || moveIn(page, item.id) === page },
        { name: 'Копія', icon: 'copy', keys: 'Ctrl+D', run: () => { const next = duplicate(page, item.id); commit(next.page, { select: next.id }); } },
        device === 'phone' && path.length > 1
          ? { name: 'Сховати на телефоні', icon: 'hide', keys: 'Delete', run: () => commit(setPlace(page, item.id, { onPhone: 'hide' }, 'desktop')) }
          : { name: 'Видалити', icon: 'trash', keys: 'Delete', run: () => commit(remove(page, item.id), { select: path.at(-2)?.id ?? null }) },
      ]
    : [];

  const keys = useRef<(event: KeyboardEvent) => void>(() => {});
  keys.current = (event) => {
    if (preview) {
      if (event.key === 'Escape') setPreview(false);
      return;
    }
    const target = event.target as HTMLElement;
    if (target.closest('input, textarea, select, [contenteditable]')) return;
    const command = event.ctrlKey || event.metaKey;
    const run = (what: () => void) => {
      event.preventDefault();
      what();
    };
    if (command && event.code === 'KeyZ') return run(event.shiftKey ? redo : undo);
    if (command && event.code === 'KeyY') return run(redo);
    if (event.key === 'Escape') return run(() => (sheet ? setSheet(null) : select(path.at(-2)?.id ?? null)));
    if (command && event.code === 'KeyD') return run(() => actions[4]?.run());
    if (event.key === 'Delete' || event.key === 'Backspace') return run(() => actions[5]?.run());
    if (event.altKey && event.key.startsWith('Arrow')) {
      const at = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(event.key);
      return run(() => !actions[at]?.off && actions[at]?.run());
    }
    // Прості стрілки й Enter потрібні самим кнопкам, тому тут лише коли людина на полотні.
    if (target !== document.body && !target.closest('.scroller')) return;
    const parent = path.at(-2);
    const list = parent ? ordered(parent, device) : page.items;
    const at = list.findIndex((one) => one.id === selected);
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') return run(() => select((list[at + 1] ?? list.at(-1))?.id ?? null));
    if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') return run(() => select((list[at - 1] ?? list[0])?.id ?? null));
    if (event.key === 'Enter' && item?.children[0]) return run(() => select(item.children[0]!.id));
  };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => keys.current(event);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (preview) return <Preview page={page} onClose={() => setPreview(false)} />;

  return (
    <div className="app" data-sheet={sheet ?? ''}>
      <header className="topbar">
        <strong className="brand">Проба редактора</strong>
        <div className="group">
          <button type="button" className="tool" aria-label="Скасувати" title="Скасувати, Ctrl+Z" disabled={!editor.canUndo} onClick={undo}><Icon name="undo" /></button>
          <button type="button" className="tool" aria-label="Повернути" title="Повернути, Ctrl+Shift+Z" disabled={!editor.canRedo} onClick={redo}><Icon name="redo" /></button>
        </div>
        <div className="choice view" role="group" aria-label="Пристрій">
          {([['desktop', 'Комп’ютер'], ['phone', 'Телефон'], ['both', 'Поруч']] as [View, string][]).map(([value, label]) => (
            <button key={value} type="button" aria-label={label} aria-pressed={view === value} onClick={() => show(value)}><Icon name={value} /><span>{label}</span></button>
          ))}
        </div>
        <button type="button" className="quiet look-button" aria-pressed={!item} onClick={() => select(null)}>Вигляд сайту</button>
        <button type="button" className="main-button" onClick={() => setPreview(true)}>Переглянути</button>
      </header>

      <aside className="panel left">
        <section className="add">
          <h2>Додати</h2>
          <p className="hint">Тягни на сторінку або натисни.</p>
          <div className="add-grid">
            {(['box', 'text', 'photo', 'button', 'badge', 'line'] as Kind[]).map((kind) => (
              <AddButton key={kind} kind={kind} onAdd={() => add(kind)} onDrag={(x, y) => { setSheet(null); setPanelDrag({ kind, x, y }); }} />
            ))}
          </div>
          <button type="button" className="wide-button" onClick={addBlock}><Icon name="plus" /> Новий блок сторінки</button>
        </section>
        <section className="tree">
          <h2>Структура</h2>
          <Tree page={page} device={device} selected={selected} covered={covered} onSelect={select} />
        </section>
      </aside>

      <main className="middle">
        <div className="pathbar">
          <nav aria-label="Шлях до вибраного">
            <button type="button" aria-current={!item} onClick={() => select(null)}>Сторінка</button>
            {path.map((one, index) => (
              <span key={one.id}>
                <Icon name="chevron" />
                <button type="button" aria-current={index === path.length - 1} onClick={() => select(one.id)}>{titleOf(one)}</button>
              </span>
            ))}
          </nav>
          <div className="actions">
            {actions.map((action) => (
              <button key={action.icon} type="button" className="tool" aria-label={action.name} title={`${action.name}, ${action.keys}`} disabled={action.off ?? false} onClick={action.run}><Icon name={action.icon} /></button>
            ))}
          </div>
        </div>
        <Canvas
          page={page}
          view={view}
          device={device}
          selected={selected}
          panelDrag={panelDrag}
          onPanelDragEnd={endPanelDrag}
          onDevice={setActive}
          onSelect={select}
          onCommit={commit}
          onDone={finish}
          onCovered={reportCovered}
        />
      </main>

      <aside className="panel right">
        {item ? (
          <Inspector key={item.id} page={page} item={item} device={device} both={view === 'both'} covered={covered[item.id]} onCommit={commit} onOver={() => finish('over')} />
        ) : (
          <div className="inspector">
            <Tasks done={done} />
            <SitePanel page={page} onCommit={commit} onPalette={() => finish('site')} />
            <section>
              <button type="button" className="wide-button" onClick={() => commit(samplePage(), { select: null })}>Повернути приклад як був</button>
              <p className="hint">Помилився — натисни «Скасувати» вгорі.</p>
            </section>
          </div>
        )}
      </aside>

      <nav className="tabs" aria-label="Панелі">
        {([['add', 'plus', 'Додати'], ['tree', 'layers', 'Структура'], ['tune', 'tune', 'Налаштування']] as [Exclude<Sheet, null>, IconName, string][]).map(([name, icon, label]) => (
          <button key={name} type="button" aria-pressed={sheet === name} onClick={() => setSheet(sheet === name ? null : name)}><Icon name={icon} />{label}</button>
        ))}
      </nav>
    </div>
  );
}

function AddButton({ kind, onAdd, onDrag }: { kind: Kind; onAdd: () => void; onDrag: (x: number, y: number) => void }) {
  const moved = useRef(false);
  const start = (event: ReactPointerEvent) => {
    if (event.button !== 0) return;
    moved.current = false;
    const from = { x: event.clientX, y: event.clientY };
    const move = (next: PointerEvent) => {
      if (Math.hypot(next.clientX - from.x, next.clientY - from.y) < 5) return;
      moved.current = true;
      stop();
      onDrag(next.clientX, next.clientY);
    };
    const stop = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
  };
  return (
    <button
      type="button"
      onPointerDown={start}
      onClick={() => {
        if (!moved.current) onAdd();
        moved.current = false;
      }}
    >
      <Icon name={kind} />
      {KIND_NAME[kind]}
    </button>
  );
}

function Tasks({ done }: { done: Task[] }) {
  return (
    <section>
      <h3>Що спробувати</h3>
      <ol className="tasks">
        {TASKS.map(({ id, title, how }) => (
          <li key={id} className={done.includes(id) ? 'is-done' : ''}>
            <i>{done.includes(id) && <Icon name="check" />}</i>
            <div>
              <b>{title}{done.includes(id) && <span className="sr"> — зроблено</span>}</b>
              <p>{how}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Tree({ page, device, selected, covered, onSelect }: { page: Page; device: Device; selected: string | null; covered: Record<string, string>; onSelect: (id: string) => void }) {
  const [opened, setOpened] = useState<Record<string, boolean>>({});
  const path = pathTo(page.items, selected).map((one) => one.id);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    list.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [selected]);

  const rows = (items: Item[], depth: number, parent?: Item): React.ReactNode =>
    items.map((one) => {
      // Шлях до вибраного розгорнутий завжди, решту людина відкриває сама.
      const open = opened[one.id] ?? path.includes(one.id);
      const place = parent?.role === 'header' ? headerSpot(parent, one) : one.place.onPhone;
      return (
        <li key={one.id}>
          <div className="row" style={{ paddingLeft: 4 + depth * 14 }}>
            {one.children.length > 0 ? (
              <button type="button" className={`fold ${open ? 'fold-open' : ''}`} aria-label={open ? 'Згорнути' : 'Розгорнути'} aria-expanded={open} onClick={() => setOpened({ ...opened, [one.id]: !open })}><Icon name="chevron" /></button>
            ) : (
              <span className="fold" />
            )}
            <button type="button" className="row-name" aria-current={one.id === selected} onClick={() => onSelect(one.id)}>
              <Icon name={kindIcon(one.kind, one.place.mode)} />
              <span>{titleOf(one)}</span>
              {covered[one.id] && <em className="warn" title="Закриває текст"><Icon name="warn" /></em>}
              {isOver(one, device) && <em>поверх</em>}
              {device === 'phone' && place === 'hide' && <em>сховано</em>}
              {device === 'phone' && place === 'menu' && <em>у меню</em>}
            </button>
          </div>
          {open && one.children.length > 0 && <ul>{rows(ordered(one, device), depth + 1, one)}</ul>}
        </li>
      );
    });

  return <ul ref={list} className="tree-list">{rows(page.items, 0)}</ul>;
}

/** Готовий сайт без редактора: посилання, меню й закріплена шапка працюють. */
function Preview({ page, onClose }: { page: Page; onClose: () => void }) {
  const [narrow, setNarrow] = useState(() => matchMedia('(max-width: 699px)').matches);
  const [asPhone, setAsPhone] = useState(false);
  const back = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const query = matchMedia('(max-width: 699px)');
    const update = () => setNarrow(query.matches);
    query.addEventListener('change', update);
    back.current?.focus();
    return () => query.removeEventListener('change', update);
  }, []);

  const framed = asPhone && !narrow;
  return (
    <div className={`preview ${framed ? 'preview-phone' : ''}`}>
      <div className="preview-page">
        <Site page={page} device={narrow || framed ? 'phone' : 'desktop'} />
      </div>
      <div className="preview-bar">
        <button ref={back} type="button" className="main-button" onClick={onClose}>Назад до редактора</button>
        {!narrow && (
          <div className="choice" role="group" aria-label="Пристрій">
            <button type="button" aria-pressed={!asPhone} onClick={() => setAsPhone(false)}><Icon name="desktop" />Комп’ютер</button>
            <button type="button" aria-pressed={asPhone} onClick={() => setAsPhone(true)}><Icon name="phone" />Телефон</button>
          </div>
        )}
      </div>
    </div>
  );
}
