import { useEffect, useRef, type ReactNode } from 'react';
import type { Editor } from './App';
import { Icon } from './Icon';
import { create, findEl, kinds, mapSection, ready, row, sectionName, setColumns, setEl, type El, type Kind, type Section, type Shape, type Tone } from './model';

const templates = ready.map(({ name, make }) => ({ name, make, look: make() }));
const tones: Record<Tone, string> = { plain: 'Звичайне', tint: 'Відтінок', accent: 'Яскраве' };
const shapes: Record<Shape, string> = { wide: 'Широке', square: 'Квадрат', arch: 'Арка' };
const counts = { 1: 'Один', 2: 'Два', 3: 'Три' };

export function Panel({ editor, reset }: { editor: Editor; reset: () => void }) {
  const { page, pick, adding, select, add, change } = editor;
  const box = useRef<HTMLElement>(null);
  const place = JSON.stringify([pick, adding]);
  useEffect(() => { box.current?.scrollTo(0, 0); }, [place]);

  const at = pick.kind === 'el' ? findEl(page, pick.id) : undefined;
  const current = at?.section ?? page.sections.find(item => pick.kind === 'section' && item.id === pick.id);

  return (
    <aside className="panel" ref={box} aria-label="Налаштування">
      {adding ? ('at' in adding ? chooseSection() : chooseElement()) : at ? elementPanel(at.el, at.section) : current ? sectionPanel(current) : pagePanel()}
    </aside>
  );

  function head(title: string, back?: { label: string; go: () => void }) {
    return (
      <header className="head">
        {back && <button type="button" className="link" onClick={back.go}>‹ {back.label}</button>}
        <h2>{title}</h2>
      </header>
    );
  }

  function pagePanel() {
    return <>
      {head('Сторінка')}
      <p className="lead">Натисніть на сторінці будь-що й правте на місці. Або виберіть секцію тут.</p>
      <ol className="sections">
        {page.sections.map(item => (
          <li key={item.id}><button type="button" onClick={() => select({ kind: 'section', id: item.id })}><Mini item={item} /><span>{sectionName(item)}</span></button></li>
        ))}
      </ol>
      <button type="button" className="add" onClick={() => add({ at: page.sections.length })}><Icon name="plus" size={18} />Додати секцію</button>
      <p className="sandbox">
        Це пісочниця: усе лежить лише у вашому браузері. <button type="button" className="link" onClick={() => { if (confirm('Повернути початковий вигляд цього прикладу? Ваші зміни в ньому зникнуть.')) reset(); }}>Повернути початковий вигляд</button>
        <br /><a href="?1">Відкрити перший варіант, із готовими блоками</a>
      </p>
    </>;
  }

  function sectionPanel(item: Section) {
    const update = (next: (item: Section) => Section) => change(mapSection(page, item.id, next));
    return <>
      {head(`Секція «${sectionName(item)}»`, { label: 'Уся сторінка', go: () => select({ kind: 'none' }) })}
      <Choice label="Стовпчики" value={String(item.columns.length)} options={counts} show={count => <Bars count={Number(count)} />} onChange={count => update(now => setColumns(now, Number(count)))} />
      <Choice label="Тло" value={item.tone} options={tones} onChange={tone => update(now => ({ ...now, tone: tone as Tone }))} />
      <div className="group">
        <h3>Що всередині</h3>
        {item.columns.map((column, i) => (
          <div className="inside" key={i}>
            {item.columns.length > 1 && <p>Стовпчик {i + 1}</p>}
            {column.map(el => (
              <button type="button" key={el.id} className="inside-el" onClick={() => select({ kind: 'el', id: el.id })}>
                <Icon name={el.kind} size={18} /><span>{describe(el)}</span>
              </button>
            ))}
            <button type="button" className="inside-el is-add" onClick={() => add({ section: item.id, column: i })}><Icon name="plus" size={18} /><span>Додати елемент</span></button>
          </div>
        ))}
      </div>
    </>;
  }

  function elementPanel(el: El, item: Section) {
    const set = (next: El, tag = '') => change(setEl(page, next), tag && `${el.id}-${tag}`);
    return <>
      {head(kinds[el.kind].name, { label: `Секція «${sectionName(item)}»`, go: () => select({ kind: 'section', id: item.id }) })}
      {fields()}
    </>;

    function fields(): ReactNode {
      switch (el.kind) {
        case 'heading':
          return <>
            <Tip />
            <Choice label="Розмір" value={el.big ? 'big' : 'usual'} options={{ usual: 'Звичайний', big: 'Великий' }} onChange={size => set({ ...el, big: size === 'big' })} />
          </>;
        case 'text':
          return <Tip />;
        case 'quote':
          return <Tip />;
        case 'photo':
          return <>
            <label className="add is-file"><Icon name="photo" size={18} />{el.src ? 'Замінити фото' : 'Вибрати фото'}
              <input type="file" accept="image/*" onChange={async event => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file) set({ ...el, src: await shrink(file) });
              }} />
            </label>
            <Choice label="Форма" value={el.shape} options={shapes} onChange={shape => set({ ...el, shape: shape as Shape })} />
          </>;
        case 'button':
          return <>
            <Tip />
            <div className="field">
              <label htmlFor="link">Куди веде</label>
              <input id="link" value={el.link} placeholder="Телефон, пошта або посилання" onChange={event => set({ ...el, link: event.target.value }, 'link')} />
            </div>
            <Choice label="Вигляд" value={el.quiet ? 'quiet' : 'main'} options={{ main: 'Головна', quiet: 'Спокійна' }} onChange={look => set({ ...el, quiet: look === 'quiet' })} />
          </>;
        case 'list':
          return <>
            <Tip />
            <div className="group">
              <h3>Рядки</h3>
              {el.rows.map((item, i) => (
                <div className="line" key={item.id}>
                  <span>{item.name || 'Порожній рядок'}</span>
                  <button type="button" aria-label="Вище" title="Вище" disabled={i === 0} onClick={() => set({ ...el, rows: el.rows.toSpliced(i, 1).toSpliced(i - 1, 0, item) })}><Icon name="up" size={18} /></button>
                  <button type="button" aria-label="Видалити рядок" title="Видалити рядок" onClick={() => set({ ...el, rows: el.rows.filter(other => other !== item) })}><Icon name="trash" size={18} /></button>
                </div>
              ))}
            </div>
            <button type="button" className="add" onClick={() => set({ ...el, rows: [...el.rows, row()] })}><Icon name="plus" size={18} />Додати рядок</button>
          </>;
      }
    }
  }

  function chooseElement() {
    return <>
      {head('Що додати?', { label: 'Назад', go: () => add(null) })}
      <div className="choose">
        {(Object.keys(kinds) as Kind[]).map(kind => (
          <button type="button" key={kind} onClick={() => editor.insertEl(create(kind))}>
            <Icon name={kind} size={24} /><b>{kinds[kind].name}</b><small>{kinds[kind].hint}</small>
          </button>
        ))}
      </div>
    </>;
  }

  function chooseSection() {
    return <>
      {head('Нова секція', { label: 'Назад', go: () => add(null) })}
      <p className="lead">Готові секції складено з тих самих елементів. Потім їх можна змінити як завгодно.</p>
      <div className="choose">
        {templates.map(({ name, make, look }) => (
          <button type="button" key={name} onClick={() => editor.insertSection(make())}><Mini item={look} /><b>{name}</b></button>
        ))}
      </div>
    </>;
  }
}

function Tip() {
  return <p className="lead">Пишіть просто на сторінці. Порожнє місце видно лише вам.</p>;
}

function describe(el: El) {
  const words = el.kind === 'list' ? el.rows.map(item => item.name).filter(Boolean).join(', ') : el.kind === 'photo' ? '' : el.text;
  return words.trim() || kinds[el.kind].name;
}

interface ChoiceProps { label: string; value: string; options: Record<string, string>; show?: (value: string) => ReactNode; onChange: (value: string) => void }
function Choice({ label, value, options, show, onChange }: ChoiceProps) {
  return (
    <div className="group" role="group" aria-label={label}>
      <h3>{label}</h3>
      <div className="choice">
        {Object.entries(options).map(([key, name]) => (
          <button type="button" key={key} aria-pressed={key === value} onClick={() => { if (key !== value) onChange(key); }}>{show?.(key)}{name}</button>
        ))}
      </div>
    </div>
  );
}

const Bars = ({ count }: { count: number }) => <span className="bars">{Array.from({ length: count }, (_, i) => <i key={i} />)}</span>;

/** Маленька схема секції. Малюється з неї самої, тому завжди схожа на справжню. */
function Mini({ item }: { item: Section }) {
  return (
    <span className="mini" data-tone={item.tone} aria-hidden="true">
      {item.columns.map((column, i) => <span key={i}>{column.slice(0, 4).map(el => <i key={el.id} data-kind={el.kind === 'heading' && el.big ? 'title' : el.kind} />)}</span>)}
    </span>
  );
}

/** Фото з телефона важить кілька мегабайтів, а сховище браузера невелике. */
async function shrink(file: File): Promise<string> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 1000 / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', .8);
}
