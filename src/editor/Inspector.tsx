// Налаштування вибраного елемента, поділені на частини. На комп’ютері вони стоять одна під одною,
// на телефоні кожна відкривається своєю кнопкою внизу.

import { useRef, useState, type ReactNode } from 'react';
import { change, differs, moveIn, moveOut, parentOf, resetPhone, setApart, setContent, setFlow, setList, setLook, setPlace, setWidth } from '../core/actions.ts';
import { readLink } from '../core/link.ts';
import { canList, cardOf, slotOf, twinsOf } from '../core/list.ts';
import { PALETTES, PHOTOS, type PhotoBook } from '../core/looks.ts';
import { flowOf, headerSpot, isOver, KIND_NAME, nudge, seen, widthOf, type Device, type Item, type Look, type Page, type Place, type Side, type SiteLook, type Target } from '../core/model.ts';
import { flat } from '../core/tree.ts';
import { titleOf, type Commit } from './state.ts';
import { Choice, Field, Icon, kindIcon, Nine, Stepper, Steps, Toggle, type IconName, type Option } from './ui.tsx';

export type GroupId = 'text' | 'photo' | 'flow' | 'fill' | 'link' | 'place' | 'cards' | 'block' | 'phone';

export interface Group {
  id: GroupId;
  label: string;
  icon: IconName;
  /** Чи є в ній те, що буває різним на комп’ютері й телефоні. */
  scoped: boolean;
}

export interface Tools {
  page: Page;
  item: Item;
  photos: PhotoBook;
  device: Device;
  target: Target;
  /** Де й який текст закриває цей елемент. */
  covered: string | undefined;
  onCommit: Commit;
  onUpload: (file: File, id: string) => void;
  onCopy: () => void;
}

/** Контейнер, діти якого можуть бути однаковими картками: сам елемент або той, у якому він лежить. */
function listFor(page: Page, item: Item): Item | undefined {
  const home = cardOf(page, item.id);
  if (home) return home.list;
  const fits = (one: Item | undefined) => (one && (one.list || canList(one)) && !cardOf(page, one.id) ? one : undefined);
  return fits(item) ?? fits(parentOf(page, item.id));
}

export function groupsOf(page: Page, item: Item): Group[] {
  const parent = parentOf(page, item.id);
  const box = item.kind === 'box';
  const words = item.kind === 'text' || item.kind === 'button' || item.kind === 'badge';
  const groups: (Group | false)[] = [
    words && { id: 'text', label: item.kind === 'text' ? 'Текст' : 'Напис', icon: 'text', scoped: true },
    item.kind === 'photo' && { id: 'photo', label: 'Фото', icon: 'photo', scoped: true },
    box && { id: 'flow', label: 'Розкладка', icon: 'column', scoped: true },
    box && { id: 'fill', label: 'Тло', icon: 'fill', scoped: true },
    (item.kind === 'text' || item.kind === 'button') && { id: 'link', label: 'Посилання', icon: 'link', scoped: false },
    listFor(page, item) !== undefined && { id: 'cards', label: 'Картки', icon: 'cards', scoped: false },
    { id: 'place', label: 'Місце', icon: 'place', scoped: true },
    !parent && box && { id: 'block', label: 'Блок', icon: 'block', scoped: false },
    (parent !== undefined || (box && item.role !== 'header' && item.place.mode !== 'column')) && { id: 'phone', label: 'Телефон', icon: 'phone', scoped: false },
  ];
  return groups.filter((group) => group !== false);
}

export function GroupBody({ id, ...tools }: Tools & { id: GroupId }) {
  switch (id) {
    case 'text': return <TextGroup {...tools} />;
    case 'photo': return <PhotoGroup {...tools} />;
    case 'flow': return <FlowGroup {...tools} />;
    case 'fill': return <FillGroup {...tools} />;
    case 'link': return <LinkGroup key={tools.item.id} {...tools} />;
    case 'place': return <PlaceGroup {...tools} />;
    case 'cards': return <CardsGroup {...tools} />;
    case 'block': return <BlockGroup {...tools} />;
    case 'phone': return <PhoneGroup {...tools} />;
  }
}

/** Спільне для всіх частин: що зараз видно й куди писати зміну. */
function useValues({ page, item, device, target, onCommit }: Tools) {
  const { place, look } = seen(item, device);
  const own = (...keys: (keyof Place | keyof Look)[]) =>
    device === 'phone' && keys.some((key) => (item.phone.place && key in item.phone.place) || (item.phone.look && key in item.phone.look));
  return {
    place,
    look,
    own,
    setP: (patch: Partial<Place>) => onCommit(setPlace(page, item.id, patch, target)),
    setL: (patch: Partial<Look>) => onCommit(setLook(page, item.id, patch, target)),
    /** Те, що діє лише на телефоні, лежить поруч з основним: відмінністю воно бути не може. */
    setBase: (patch: Partial<Place>) => onCommit(setPlace(page, item.id, patch, 'both')),
  };
}

// ——— Слова ———

const TEXTS: Option<Look['text']>[] = [
  { value: 'huge', label: 'Дуже великий' },
  { value: 'title', label: 'Заголовок' },
  { value: 'heading', label: 'Підзаголовок' },
  { value: 'lead', label: 'Вступ' },
  { value: 'body', label: 'Звичайний' },
  { value: 'small', label: 'Дрібний' },
];

const SIDES: Option<Side>[] = [
  { value: 'start', label: 'Ліворуч', icon: 'start', short: true },
  { value: 'center', label: 'Посередині', icon: 'center', short: true },
  { value: 'end', label: 'Праворуч', icon: 'end', short: true },
];

/** Край, який елемент бере в контейнера, доки не має свого. */
function sideOf(parent: Item | undefined, device: Device): Side {
  if (!parent) return 'start';
  const { place } = seen(parent, device);
  if (flowOf(parent, device) !== 'column') return 'start';
  const side = place.mode === 'column' ? place.align : place.along;
  return side === 'stretch' ? 'start' : side;
}

function SideField({ tools, label }: { tools: Tools; label: string }) {
  const { place, own, setP } = useValues(tools);
  const usual = sideOf(parentOf(tools.page, tools.item.id), tools.device);
  return (
    <Field label={label} changed={own('side')}>
      <Choice value={place.side === 'auto' ? usual : place.side} options={SIDES} onPick={(side) => setP({ side: side === usual ? 'auto' : side })} />
    </Field>
  );
}

function TextGroup(tools: Tools) {
  const { page, item, onCommit } = tools;
  const { look, own, setL } = useValues(tools);
  return (
    <>
      <textarea
        aria-label="Слова"
        data-words
        rows={item.kind === 'text' ? 3 : 1}
        value={item.content.text ?? ''}
        placeholder="Напиши тут"
        onChange={(event) => onCommit(setContent(page, item.id, { text: event.target.value }), { tag: `text-${item.id}` })}
      />
      {tools.target === 'phone' && <p className="hint">Слова в комп’ютера й телефона спільні.</p>}
      {item.kind === 'text' && (
        <>
          <Field label="Стиль" changed={own('text')}>
            <Choice shape="pairs" value={look.text} options={TEXTS} onPick={(text) => setL({ text })} />
          </Field>
          <Field label="Колір" changed={own('color')}>
            <Choice value={look.color} options={[{ value: 'auto', label: 'Звичайний' }, { value: 'muted', label: 'Тихіший' }, { value: 'accent', label: 'Яскравий' }]} onPick={(color) => setL({ color })} />
          </Field>
          <SideField tools={tools} label="Де стоїть" />
        </>
      )}
      {item.kind === 'button' && (
        <Field label="Вигляд кнопки" changed={own('button')}>
          <Choice value={look.button} options={[{ value: 'filled', label: 'Залита' }, { value: 'outline', label: 'Контур' }, { value: 'plain', label: 'Лише слова' }]} onPick={(button) => setL({ button })} />
        </Field>
      )}
      {item.kind === 'badge' && (
        <>
          <Fills tools={tools} label="Колір" only={['accent', 'dark', 'card', 'soft', 'base']} />
          <ShadowField tools={tools} />
          <TiltField tools={tools} />
        </>
      )}
    </>
  );
}

// ——— Фото ———

function PhotoGroup(tools: Tools) {
  const { page, item, device, onCommit } = tools;
  const { look, own, setL } = useValues(tools);
  const parent = parentOf(page, item.id);
  const inGrid = parent !== undefined && flowOf(parent, device) === 'grid';
  return (
    <>
      <Photos tools={tools} />
      {!inGrid && (
        <Field label="Форма" changed={own('ratio')}>
          <Choice value={look.ratio} options={[{ value: 'free', label: 'Своя' }, { value: 'wide', label: 'Широка' }, { value: 'square', label: 'Квадрат' }, { value: 'tall', label: 'Висока' }]} onPick={(ratio) => setL({ ratio })} />
        </Field>
      )}
      {(inGrid || look.ratio !== 'free') && <FocusField tools={tools} />}
      <CornersField tools={tools} />
      <ShadowField tools={tools} />
      <TiltField tools={tools} />
      <label className="stack">
        Що на фото
        <input type="text" value={item.content.alt ?? ''} placeholder="Наприклад: свічка на вікні" onChange={(event) => onCommit(setContent(page, item.id, { alt: event.target.value }), { tag: `alt-${item.id}` })} />
        <small>Прочитають тим, хто не бачить. Допоможе й пошуку.</small>
      </label>
    </>
  );
}

function Photos({ tools: { page, item, photos, onCommit, onUpload } }: { tools: Tools }) {
  const file = useRef<HTMLInputElement>(null);
  const chosen = item.content.photo ?? '';
  return (
    <>
      <button type="button" className="wide-button" onClick={() => file.current?.click()}><Icon name="upload" /> Завантажити своє фото</button>
      <input
        ref={file}
        type="file"
        accept="image/*"
        hidden
        onChange={(event) => {
          const picked = event.target.files?.[0];
          // Без очищення те саме фото вдруге не вибралося б.
          event.target.value = '';
          if (picked) onUpload(picked, item.id);
        }}
      />
      <div className="photos">
        {Object.entries(photos).map(([key, photo]) => (
          <button key={key} type="button" aria-label={photo.name} title={photo.name} aria-pressed={key === chosen} onClick={() => onCommit(setContent(page, item.id, { photo: key === chosen ? '' : key }))}>
            <img src={photo.url} alt="" loading="lazy" draggable={false} />
          </button>
        ))}
      </div>
    </>
  );
}

function FocusField({ tools }: { tools: Tools }) {
  const { look, own, setL } = useValues(tools);
  return (
    <Field label="Що лишити, коли фото обрізається" changed={own('focusX', 'focusY')}>
      <Nine x={look.focusX} y={look.focusY} onPick={(focusX, focusY) => setL({ focusX, focusY })} />
    </Field>
  );
}

function CornersField({ tools }: { tools: Tools }) {
  const { look, own, setL } = useValues(tools);
  return (
    <Field label="Кути" changed={own('corners')}>
      <Choice value={look.corners} options={[{ value: 'none', label: 'Прямі' }, { value: 'site', label: 'Як на сайті' }, { value: 'round', label: 'Коло' }]} onPick={(corners) => setL({ corners })} />
    </Field>
  );
}

function ShadowField({ tools }: { tools: Tools }) {
  const { look, own, setL } = useValues(tools);
  return (
    <Field label="Тінь" changed={own('shadow')}>
      <Choice value={look.shadow} options={[{ value: 'none', label: 'Немає' }, { value: 'soft', label: 'Легка' }, { value: 'strong', label: 'Сильна' }]} onPick={(shadow) => setL({ shadow })} />
    </Field>
  );
}

function TiltField({ tools }: { tools: Tools }) {
  const { look, own, setL } = useValues(tools);
  return (
    <Field label="Нахил" changed={own('tilt')}>
      <Choice value={look.tilt} options={[{ value: -1, label: 'Ліворуч' }, { value: 0, label: 'Рівно' }, { value: 1, label: 'Праворуч' }]} onPick={(tilt) => setL({ tilt })} />
    </Field>
  );
}

// ——— Контейнер ———

function FlowGroup(tools: Tools) {
  const { page, item, device, target, onCommit } = tools;
  const { place, own, setP } = useValues(tools);
  const flow = flowOf(item, device);
  // Край вибрано для режиму комп’ютера, а на телефоні ряд міг стати стовпчиком.
  const column = place.mode === 'column';
  const side = place.align === 'stretch' ? null : place.align;
  const third: Option<typeof flow> = device === 'phone' ? { value: 'two', label: 'По дві', icon: 'two' } : { value: 'grid', label: 'Сітка', icon: 'grid' };
  const boxes = item.children.length > 1 && item.children.every((child) => child.kind === 'box');
  return (
    <>
      {item.role === 'header' ? (
        <p className="hint">Шапка завжди ставить вміст у ряд. Що сховати в меню телефона, вибирають у самому посиланні: «Телефон».</p>
      ) : (
        <Field label="Як стоїть вміст" changed={device === 'phone' && place.phoneFlow !== 'auto'}>
          <Choice value={flow} options={[{ value: 'column', label: 'Стовпчик', icon: 'column' }, { value: 'row', label: 'Ряд', icon: 'row' }, third]} onPick={(next) => onCommit(setFlow(page, item.id, next, target))} />
        </Field>
      )}
      {flow !== 'grid' && (
        <Field label="До якого краю" changed={own('align', 'along')}>
          <Nine x={column ? side : place.along} y={column ? place.along : side} onPick={(x, y) => setP(column ? { align: x, along: y } : { along: x, align: y })} />
        </Field>
      )}
      {!column && place.mode === 'row' && boxes && (
        <Toggle on={place.align === 'stretch'} label="Однакова висота" onChange={(on) => setP({ align: on ? 'stretch' : 'start' })} />
      )}
      <Steps label="Проміжок між елементами" value={place.gap} changed={own('gap')} onPick={(gap) => setP({ gap })} />
      <Steps label="Відступ від країв" value={place.pad} changed={own('pad')} onPick={(pad) => setP({ pad })} />
    </>
  );
}

const FILLS: { value: Look['fill']; label: string }[] = [
  { value: 'none', label: 'Без тла' },
  { value: 'base', label: 'Як сторінка' },
  { value: 'soft', label: 'М’яке' },
  { value: 'card', label: 'Картка' },
  { value: 'accent', label: 'Яскраве' },
  { value: 'dark', label: 'Темне' },
  { value: 'glow', label: 'Світіння' },
  { value: 'photo', label: 'Фото' },
];

function Fills({ tools, label, only }: { tools: Tools; label: string; only?: Look['fill'][] }) {
  const { look, own, setL } = useValues(tools);
  return (
    <Field label={label} changed={own('fill')}>
      <div className="fills">
        {FILLS.filter(({ value }) => !only || only.includes(value)).map((fill) => (
          <button key={fill.value} type="button" aria-pressed={look.fill === fill.value} onClick={() => setL({ fill: fill.value, ...(fill.value === 'photo' && look.shade === 'none' ? { shade: 'some' } : {}) })}>
            <i className={`swatch swatch-${fill.value}`} style={swatch(fill.value, tools.page.site)} />
            {fill.label}
          </button>
        ))}
      </div>
    </Field>
  );
}

function swatch(fill: Look['fill'], site: SiteLook) {
  const color = PALETTES[site.palette] ?? PALETTES.dusk!;
  switch (fill) {
    case 'none': return {};
    case 'glow': return { background: `radial-gradient(circle at 50% 90%, ${color.accent}, ${color.dark} 75%)` };
    case 'photo': return { background: `url("${PHOTOS.window!.url}") center / cover` };
    default: return { background: color[fill] };
  }
}

function FillGroup(tools: Tools) {
  const { look, own, setL } = useValues(tools);
  const inside = parentOf(tools.page, tools.item.id) !== undefined;
  return (
    <>
      <Fills tools={tools} label="Колір тла" />
      {look.fill === 'photo' && (
        <>
          <Photos tools={tools} />
          <Field label="Затемнити фото" changed={own('shade')}>
            <Choice value={look.shade} options={[{ value: 'none', label: 'Ні' }, { value: 'some', label: 'Трохи' }, { value: 'strong', label: 'Сильно' }]} onPick={(shade) => setL({ shade })} />
          </Field>
          <FocusField tools={tools} />
        </>
      )}
      {inside && <CornersField tools={tools} />}
      {inside && <ShadowField tools={tools} />}
    </>
  );
}

// ——— Посилання ———

function LinkGroup({ page, item, onCommit }: Tools) {
  const { to, href } = item.content;
  const [where, setWhere] = useState<'none' | 'block' | 'out'>(to ? 'block' : href ? 'out' : 'none');
  const blocks = page.items.filter((block) => block.role !== 'header');
  const address = readLink(href ?? '');
  const set = (content: Item['content'], tag?: string) => onCommit(setContent(page, item.id, content), tag ? { tag } : {});
  return (
    <>
      <Field label="Куди веде">
        <Choice
          value={where}
          options={[{ value: 'none', label: 'Нікуди' }, { value: 'block', label: 'До блока' }, { value: 'out', label: 'Назовні' }]}
          onPick={(next) => {
            setWhere(next);
            set(next === 'none' ? { to: '', href: '' } : next === 'block' ? { to: to || (blocks[0]?.id ?? ''), href: '' } : { to: '' });
          }}
        />
      </Field>
      {where === 'block' && (
        <label className="stack">
          Блок на цій сторінці
          <select value={to ?? ''} onChange={(event) => set({ to: event.target.value })}>
            {!blocks.some((block) => block.id === to) && <option value="">Вибери блок</option>}
            {blocks.map((block) => <option key={block.id} value={block.id}>{titleOf(block)}</option>)}
          </select>
        </label>
      )}
      {where === 'out' && (
        <label className="stack">
          Сайт, телефон, пошта або нік у Telegram
          <input type="text" inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={href ?? ''} placeholder="example.com" onChange={(event) => set({ href: event.target.value }, `href-${item.id}`)} />
          <small className={href && !address ? 'wrong' : ''}>{address ? address.says : href ? 'Не схоже на адресу. Приклади: example.com, +380 00 000 00 00, poshta@example.com, @nik' : 'Впиши адресу так, як звик: редактор сам зрозуміє, що це.'}</small>
        </label>
      )}
      <p className="hint">Посилання працюють у перегляді сайту.</p>
    </>
  );
}

// ——— Місце серед сусідів ———

const PARTS = ['1/4', '1/3', '1/2', '2/3', '3/4'] as const;

function PlaceGroup(tools: Tools) {
  const { page, item, device, target, covered, onCommit } = tools;
  const { place, own, setP } = useValues(tools);
  const parent = parentOf(page, item.id);
  const flow = parent ? flowOf(parent, device) : 'page';
  const over = isOver(item, device);
  const inHeader = parent?.role === 'header';
  const row = flow === 'row';
  const width = parent && flow !== 'page' ? widthOf(item, flow, device) : 'full';
  const out = parent && moveOut(page, item.id, device);
  const into = parent && moveIn(page, item.id, device);
  return (
    <>
      {parent && !inHeader && flow !== 'grid' && item.kind !== 'line' && (
        <Field label="Ширина" changed={own('width')}>
          <Choice
            shape="widths"
            value={width === 'share' ? 'full' : width}
            options={[{ value: 'auto', label: 'За вмістом' }, { value: 'full', label: row && !over ? 'Порівну з іншими' : 'Уся ширина' }, ...PARTS.map((value) => ({ value, label: value }))]}
            onPick={(next) => onCommit(setWidth(page, item.id, next, target))}
          />
        </Field>
      )}
      {flow === 'grid' && !over && (
        <Field label="Місце в сітці" changed={own('span', 'rows')}>
          <Stepper label="Колонок із 12" value={place.span} min={1} max={12} onPick={(span) => setP({ span })} />
          <Stepper label="Рядків" value={place.rows} min={1} max={6} onPick={(rows) => setP({ rows })} />
        </Field>
      )}
      {flow === 'column' && !inHeader && !over && item.kind !== 'text' && item.kind !== 'line' && <SideField tools={tools} label="Де стоїть" />}
      {item.kind === 'box' && item.role !== 'header' && (
        <Field label="Найменша висота" changed={own('height')}>
          <Choice value={place.height} options={[{ value: 'auto', label: 'За вмістом' }, { value: 'half', label: 'Пів екрана' }, { value: 'full', label: 'Екран' }]} onPick={(height) => setP({ height })} />
        </Field>
      )}
      {!parent && (
        <Field label="Ширина вмісту" changed={own('inner')}>
          <Choice value={place.inner} options={[{ value: 'narrow', label: 'Вузька' }, { value: 'normal', label: 'Звичайна' }, { value: 'wide', label: 'До країв' }]} onPick={(inner) => setP({ inner })} />
        </Field>
      )}
      {parent && !over && flow !== 'grid' && (
        <Field label={row || inHeader ? 'Відсунути від сусіда ліворуч' : 'Відсунути від верхнього сусіда'} changed={own('before')}>
          <Choice value={place.before} options={[{ value: 'none', label: 'Ні' }, { value: 'some', label: 'Трохи' }, { value: 'more', label: 'Більше' }, { value: 'edge', label: 'До краю' }]} onPick={(before) => setP({ before })} />
        </Field>
      )}
      {parent && !inHeader && (
        <>
          <Toggle on={place.over !== null} label="Поверх" hint="Кріпиться до краю й не штовхає сусідів" onChange={(on) => setP({ over: on ? { x: 'end', y: 'start', dx: 0, dy: 0 } : null })} />
          {over && place.over && (
            <Field label={`Кріпиться до «${titleOf(parent)}»`} changed={own('over')}>
              <div className="nine-row">
                <Nine x={place.over.x} y={place.over.y} onPick={(x, y) => setP({ over: { x, y, dx: 0, dy: 0 } })} />
                <div className="nudge">
                  {([['up', 'вгору', 0, -1], ['left', 'ліворуч', -1, 0], ['right', 'праворуч', 1, 0], ['down', 'вниз', 0, 1]] as const).map(([icon, way, dx, dy]) => {
                    const next = nudge(place.over!, dx, dy);
                    const stuck = next.dx === place.over!.dx && next.dy === place.over!.dy;
                    return <button key={icon} type="button" aria-label={`Зсунути ${way}`} disabled={stuck} onClick={() => setP({ over: next })}><Icon name={icon} /></button>;
                  })}
                </div>
              </div>
            </Field>
          )}
          {over && covered && <p className="notice"><Icon name="warn" /> Закриває текст, {covered}. Посунь або вимкни «Поверх».</p>}
        </>
      )}
      {(out !== page || into !== page) && parent && target !== 'phone' && (
        <div className="moves">
          {out && out !== page && <button type="button" className="wide-button" title="Alt+←" onClick={() => onCommit(out)}><Icon name="out" /> Винести з «{titleOf(parent)}»</button>}
          {into && into !== page && <button type="button" className="wide-button" title="Alt+→" onClick={() => onCommit(into)}><Icon name="into" /> Занести в сусідній контейнер</button>}
        </div>
      )}
    </>
  );
}

// ——— Однакові картки ———

const cardName = (card: Item, index: number) => {
  const words = flat(card.children).find((item) => item.kind === 'text' && !item.content.off && item.content.text)?.content.text;
  return words ? words.slice(0, 28) : `Картка ${index + 1}`;
};

function CardsGroup({ page, item, onCommit, onCopy }: Tools) {
  const list = listFor(page, item);
  if (!list) return null;
  const home = cardOf(page, item.id);
  const inside = home && home.card.id !== item.id;
  const twins = [item.id, ...twinsOf(page, item.id)];
  return (
    <>
      <Toggle on={list.list === true} label="Однакові картки" hint="Змінив вигляд однієї — змінилися всі. Тексти й фото в кожної свої" onChange={(on) => onCommit(setList(page, list.id, on))} />
      {home && !inside && <Toggle on={item.apart === true} label="Виділити цю картку" hint="Її тло, кути й тінь будуть свої" onChange={(on) => onCommit(setApart(page, item.id, on))} />}
      {inside && (
        <Field label={`У яких картках показувати «${titleOf(item)}»`}>
          {home.list.children.filter((card) => card.kind === 'box').map((card, index) => {
            const own = flat(card.children).find((one) => twins.includes(one.id) && slotOf(one) === slotOf(item));
            return own && <Toggle key={card.id} on={!own.content.off} label={cardName(card, index)} onChange={(on) => onCommit(setContent(page, own.id, { off: !on }))} />;
          })}
        </Field>
      )}
      {home && !inside && <button type="button" className="wide-button" onClick={onCopy}><Icon name="plus" /> Ще одна картка</button>}
    </>
  );
}

// ——— Блок сторінки ———

function BlockGroup({ page, item, onCommit }: Tools) {
  return (
    <>
      <NameField page={page} item={item} onCommit={onCommit} label="Назва блока" hint="За нею блок видно в структурі й у посиланнях" />
      <Field label="Що це">
        <Choice
          value={item.role}
          options={[{ value: 'plain', label: 'Звичайний' }, { value: 'header', label: 'Шапка' }, { value: 'footer', label: 'Підвал' }]}
          onPick={(role) => onCommit(change(page, item.id, (one) => ({ ...one, role, ...(role === 'header' ? { place: { ...one.place, mode: 'row', align: 'center' } } : {}) })))}
        />
      </Field>
      {item.role === 'header' && <Toggle on={item.place.sticky} label="Закріпити вгорі" hint="Видно в перегляді сайту" onChange={(sticky) => onCommit(setPlace(page, item.id, { sticky }, 'both'))} />}
    </>
  );
}

function NameField({ page, item, onCommit, label, hint }: { page: Page; item: Item; onCommit: Commit; label: string; hint?: string }) {
  return (
    <label className="stack">
      {label}
      <input type="text" value={item.name === KIND_NAME[item.kind] ? titleOf(item) : item.name} onChange={(event) => onCommit(change(page, item.id, (one) => ({ ...one, name: event.target.value })), { tag: `name-${item.id}` })} />
      {hint && <small>{hint}</small>}
    </label>
  );
}

// ——— Телефон ———

function PhoneGroup(tools: Tools) {
  const { page, item, onCommit } = tools;
  const { setBase } = useValues(tools);
  const parent = parentOf(page, item.id);
  const { onPhone, overOnPhone } = seen(item, 'phone').place;
  const folds = item.kind === 'box' && item.role !== 'header' && item.place.mode !== 'column';
  return (
    <>
      {parent?.role === 'header' ? (
        <Field label="Де стоїть на телефоні">
          <Choice value={headerSpot(parent, item)} options={[{ value: 'show', label: 'На виду' }, { value: 'menu', label: 'У меню' }, { value: 'hide', label: 'Сховати' }]} onPick={(next) => setBase({ onPhone: next })} />
        </Field>
      ) : (
        parent && <Toggle on={onPhone === 'hide'} label="Сховати на телефоні" onChange={(hide) => setBase({ onPhone: hide ? 'hide' : 'auto' })} />
      )}
      {folds && (
        <Field label="Як стоїть вміст на телефоні">
          <Choice shape="pairs" value={item.place.phoneFlow} options={[{ value: 'auto', label: 'Сам вирішує' }, { value: 'column', label: 'Стовпчик' }, { value: 'two', label: 'По дві' }, { value: 'row', label: 'Ряд' }]} onPick={(phoneFlow) => (phoneFlow === 'auto' ? setBase({ phoneFlow }) : onCommit(setFlow(page, item.id, phoneFlow, 'phone')))} />
        </Field>
      )}
      {parent && seen(item, 'phone').place.over && (
        <Field label="Закріплений поверх">
          <Choice value={overOnPhone} options={[{ value: 'keep', label: 'Лишити поверх' }, { value: 'flow', label: 'Поставити в порядок' }]} onPick={(next) => setBase({ overOnPhone: next })} />
        </Field>
      )}
      {differs(item) ? (
        <button type="button" className="wide-button" onClick={() => onCommit(resetPhone(page, item.id))}>Зробити, як на комп’ютері</button>
      ) : (
        <p className="hint">Зараз телефон бере все з комп’ютера.</p>
      )}
    </>
  );
}

// ——— Права панель на комп’ютері ———

/** Що відкрите, пам’ятаємо між елементами: людина часто міняє те саме в кількох поспіль. */
const CLOSED: Partial<Record<GroupId, boolean>> = { link: true, phone: true, block: true, cards: true, place: true };

export function Inspector({ scope, ...tools }: Tools & { scope: ReactNode }) {
  const { page, item, device } = tools;
  const [closed, setClosed] = useState(CLOSED);
  const place = seen(item, device).place;
  const home = cardOf(page, item.id);
  return (
    <div className="inspector">
      <header className="who">
        <Icon name={kindIcon(item.kind, place.mode)} />
        <input
          aria-label="Назва в структурі"
          value={item.name === KIND_NAME[item.kind] ? titleOf(item) : item.name}
          onChange={(event) => tools.onCommit(change(page, item.id, (one) => ({ ...one, name: event.target.value })), { tag: `name-${item.id}` })}
        />
      </header>
      {scope}
      {home && !(home.card.id === item.id && item.apart) && <p className="scope"><Icon name="cards" /> Вигляд спільний для всіх карток, вміст у кожної свій</p>}
      {tools.covered && isOver(item, device) && <p className="notice"><Icon name="warn" /> Закриває текст, {tools.covered}</p>}
      {groupsOf(page, item).map((group) => (
        <section key={group.id} className="fold-group">
          <h3>
            <button type="button" aria-expanded={!closed[group.id]} onClick={() => setClosed({ ...closed, [group.id]: !closed[group.id] })}>
              <Icon name={group.icon} /> {group.label} <Icon name="chevron" />
            </button>
          </h3>
          {!closed[group.id] && <div className="fold-body"><GroupBody id={group.id} {...tools} /></div>}
        </section>
      ))}
    </div>
  );
}
