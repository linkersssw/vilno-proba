import { useState, type MouseEvent, type ReactNode } from 'react';
import { alignOf, roleSize } from '../core/css';
import { href, kindName, roles, ROOT, titleOf, type BoxNode, type ImageNode, type Layout, type Look, type Node, type Role, type Step, type TextNode, type Tone } from '../core/model';
import { evenCols, isTop, parentOf } from '../core/ops';
import { photoUrl } from './assets';
import { Check, Choice, Field, Label, More, PhotoInput, Pick } from './controls';
import { Icon } from './Icon';
import { Palette } from './Palette';
import { currentLook, group, hide, patch, resetPhone, select, set, setLook, ungroup, useEditor } from './store';

const steps = { 0: 'Без', 1: 'S', 2: 'M', 3: 'L', 4: 'XL' };
const aligns = { start: 'Ліворуч', center: 'Центр', end: 'Праворуч' };
const splits: number[][] = [[1, 2], [2, 1], [1, 3], [3, 1]];

/** Спершу те, що міняють щоразу. Рідкісне лежить у «Ще» внизу: воно не зникло, але й не заважає. */
export function NodePanel() {
  const { page, selected, device } = useEditor();
  const node = selected ? page.nodes[selected] : undefined;
  if (!node) return <>
    <p className="lead">Виберіть текст, фото або інший елемент на сторінці, щоб змінити його.</p>
    <button type="button" className="plain" onClick={() => set({ panel: 'tree' })}><Icon name="tree" />Вибрати з переліку</button>
  </>;
  const look = currentLook(node);
  const top = isTop(page, node.id);
  const parent = parentOf(page, node.id)!;
  const inRow = !top && currentLook(parent).layout === 'row';
  const give = (value: Look, tag?: string) => setLook(node.id, value, tag);
  /** Чи інакше це на телефоні. Якщо так, поруч із назвою є «Як на комп’ютері». */
  const back = (...keys: (keyof Look)[]) => {
    if (device !== 'phone') return undefined;
    return keys.some(key => node.phone && key in node.phone) ? () => resetPhone(node.id, keys) : false;
  };

  return <>
    {look.hidden && <p className="lead is-note"><Icon name="hidden" size={16} /><span>{device === 'phone' ? 'Сховано на телефоні.' : 'Сховано: на сторінці цього не видно.'} <button type="button" className="link" onClick={() => hide(node.id, false)}>Показати</button></span></p>}
    {device === 'phone' && <p className="lead device-tip"><Icon name="phone" size={16} />Так позначені зміни лише для телефона</p>}
    {settings(node)}
  </>;

  function settings(item: Node): ReactNode {
    switch (item.kind) {
      case 'text': return textSettings(item);
      case 'image': return imageSettings(item);
      case 'button': return <>
        <LinkField value={item.link} must onChange={link => patch(item.id, { link }, 'link')} />
        <Choice label="Вигляд" value={look.button ?? 'main'} options={{ main: 'Головна', outline: 'З рамкою', link: 'Текстом' }} onChange={button => give({ button: button === 'main' ? undefined : button })} />
        {align()}
        <More changed={!!look.size || !!look.hidden}>{size()}{rest()}</More>
      </>;
      case 'line': return <>{size()}{look.size && align()}<More changed={!!look.hidden}>{rest()}</More></>;
      case 'box': return top ? sectionSettings(item) : groupSettings(item);
    }
  }

  function textSettings(item: TextNode) {
    return <>
      <Pick label="Тип тексту" value={item.role} options={roles} onChange={role => patch(item.id, { role: role as Role })} />
      <Choice label="Розмір" value={String(look.textSize ?? roleSize[item.role])} reset={back('textSize')} options={{ 0: 'XS', 1: 'S', 2: 'M', 3: 'L', 4: 'XL', 5: '2XL', 6: '3XL' }}
        onChange={value => give({ textSize: Number(value) === roleSize[item.role] && device === 'desktop' ? undefined : Number(value) as Look['textSize'] })} />
      <Choice label="Колір" value={look.color ?? 'usual'} options={{ usual: 'Звичайний', muted: 'Тихий', accent: 'Акцент' }} onChange={color => give({ color: color === 'usual' ? undefined : color })} />
      {align()}
      <Choice label="Перелік" value={item.list ?? 'none'} options={{ none: 'Ні', bullet: '• Крапки', number: '1. Числа' }} onChange={list => patch(item.id, { list: list === 'none' ? undefined : list })} />
      <More changed={!!look.size || !!look.hidden}>{size()}{rest()}</More>
    </>;
  }

  function imageSettings(item: ImageNode) {
    const src = item.src && photoUrl(item.src);
    const aim = (event: MouseEvent<HTMLButtonElement>) => {
      const rect = event.currentTarget.getBoundingClientRect();
      if (!event.detail) return;
      patch(item.id, { focus: [Math.round((event.clientX - rect.left) / rect.width * 100), Math.round((event.clientY - rect.top) / rect.height * 100)] });
    };
    return <>
      <PhotoButton label={item.src ? 'Замінити фото' : 'Вибрати фото'} onPick={photo => patch(item.id, { src: photo, focus: [50, 50] })} />
      <Choice label="Форма" value={look.ratio ?? 'own'} reset={back('ratio')} options={{ own: 'Своя', square: '1:1', landscape: '4:3', wide: '16:9', portrait: '3:4' }} onChange={ratio => give({ ratio: ratio === 'own' ? undefined : ratio })} />
      {src && look.ratio && (
        <div className="group">
          <Label text="Найважливіше місце" />
          <button type="button" className="focus" aria-label="Натисніть на найважливіше місце фото" onClick={aim}><img src={src} alt="" draggable={false} /><i style={{ left: `${item.focus[0]}%`, top: `${item.focus[1]}%` }} /></button>
        </div>
      )}
      {size()}
      {look.size && align()}
      <Choice label="Кути" value={look.round ?? 'theme'} options={{ theme: 'Як у темі', none: 'Прямі', full: 'Коло' }} onChange={round => give({ round: round === 'theme' ? undefined : round })} />
      <Field label="Що на фото" value={item.alt} hint="Для тих, хто слухає сторінку" onChange={alt => patch(item.id, { alt }, 'alt')} />
      <More changed={!!item.link || !!look.hidden}><LinkField value={item.link} onChange={link => patch(item.id, { link }, 'link')} />{rest()}</More>
    </>;
  }

  function sectionSettings(item: BoxNode) {
    return <>
      {background(item)}
      {height()}
      {look.height && valign()}
      <Choice label="Ширина вмісту" value={look.width ?? 'normal'} options={{ narrow: 'Вузько', normal: 'Звичайно', wide: 'Широко', full: 'До країв' }} onChange={width => give({ width: width === 'normal' ? undefined : width })} />
      {align()}
      {step('Відступ угорі й унизу', 'pad', 3)}
      {step('Відстань між елементами', 'gap', 2)}
      {inside(item)}
      {layout(item)}
      {!look.height && look.layout === 'grid' && valign()}
      <More changed={!!look.reverse || !!item.name || !!look.hidden}>{order()}{name(item)}{rest()}</More>
    </>;
  }

  function groupSettings(item: BoxNode) {
    return <>
      {layout(item)}
      {step('Відстань між елементами', 'gap', 2)}
      {align()}
      {(look.layout === 'row' || look.layout === 'grid' || look.height) && valign()}
      {background(item)}
      {step('Відступ усередині', 'pad', 0)}
      <Check label="Рамка" value={!!look.border} onChange={border => give({ border: border || undefined })} />
      {inside(item)}
      <More changed={!!look.size || !!look.height || !!look.reverse || !!item.name || !!look.hidden}>{size()}{height()}{order()}{name(item)}{rest()}</More>
    </>;
  }

  function step(label: string, key: 'gap' | 'pad', usual: Step) {
    return <Choice label={label} value={String(look[key] ?? usual)} reset={back(key)} options={steps} onChange={value => give({ [key]: Number(value) as Step })} />;
  }

  /** Показує, як воно стоїть насправді. Те саме, що в групи навколо, не записуємо: зміниться група — зміниться й воно. */
  function align() {
    const between = node!.kind === 'box' && look.layout === 'row';
    if (inRow && node!.kind !== 'box') return null;
    const around = alignOf(page, parent, device);
    const now = look.align === 'between' ? (between ? 'between' : around) : look.align ?? around;
    return <Choice<string> label="Вирівняти" value={now} reset={back('align')} options={{ ...aligns, ...(between ? { between: 'По краях' } : {}) } as Record<string, string>}
      onChange={value => give({ align: value === around && device === 'desktop' ? undefined : value as Look['align'] })} />;
  }

  function size() {
    return <Choice label="Ширина" value={String(look.size ?? 100)} reset={back('size')} options={{ 25: '¼', 50: '½', 75: '¾', 100: 'Уся' }} onChange={value => give({ size: value === '100' ? undefined : Number(value) as Look['size'] })} />;
  }

  function height() {
    return <Choice label="Висота" value={look.height ?? 'auto'} reset={back('height')} options={{ auto: 'За вмістом', half: 'Пів екрана', screen: 'Екран' }} onChange={value => give({ height: value === 'auto' ? undefined : value })} />;
  }

  function valign() {
    const grid = look.layout === 'grid';
    return <Choice label="По висоті" value={look.valign ?? (grid && !look.height ? 'start' : 'center')} reset={back('valign')} options={{ start: 'Угорі', center: 'Центр', end: 'Унизу', ...(grid ? { stretch: 'Рівні' } : {}) }} onChange={value => give({ valign: value })} />;
  }

  function order() {
    return <Check label={device === 'phone' ? 'Зворотний порядок на телефоні' : 'Зворотний порядок'} value={!!look.reverse} onChange={reverse => give({ reverse: device === 'phone' ? reverse : reverse || undefined })} />;
  }

  function name(item: BoxNode) {
    return <Field label="Назва для себе" value={item.name ?? ''} hint={titleOf(page, item.id)} note="Відвідувачі її не бачать." onChange={value => patch(item.id, { name: value || undefined }, 'name')} />;
  }

  function rest() {
    return <>
      <Check label={device === 'phone' ? 'Сховати на телефоні' : 'Сховати'} value={!!look.hidden} onChange={hidden => hide(node!.id, hidden)} />
      {!top && (
        <div className="group is-actions">
          <button type="button" className="plain" onClick={group}>Загорнути в групу</button>
          {node!.kind === 'box' && node!.children.length > 0 && <button type="button" className="plain" onClick={ungroup}>Розібрати групу</button>}
        </div>
      )}
    </>;
  }

  function layout(item: BoxNode) {
    const now = look.layout ?? 'column';
    const cols = look.cols ?? [1];
    return <>
      <Choice label="Розташування" value={now} reset={back('layout', 'cols')} options={{ column: <><Bars kind="column" />Стовпчик</>, row: <><Bars kind="row" />Рядок</>, grid: <><Bars kind="grid" />Сітка</> }}
        onChange={(next: Layout) => give({ layout: next, ...(next === 'grid' && !(item.look.cols && item.look.cols.length > 1) ? { cols: evenCols(Math.min(3, Math.max(2, item.children.length))) } : {}) })} />
      {now === 'grid' && <>
        <Choice label="Стовпчиків" value={String(cols.length)} reset={back('cols')} options={{ 1: '1', 2: '2', 3: '3', 4: '4', 5: '5', 6: '6' }} onChange={count => give({ cols: evenCols(Number(count)) })} />
        {cols.length === 2 && <Choice label="Ширина стовпчиків" value={cols.join(':')} reset={back('cols')} options={{ '1:1': '1:1', ...Object.fromEntries(splits.map(split => [split.join(':'), split.join(':')])) } as Record<string, string>} onChange={split => give({ cols: split.split(':').map(Number) })} />}
      </>}
    </>;
  }

  /** Групи без тла й рамки на сторінці не видно, тому даємо до них дорогу звідси. */
  function inside(item: BoxNode) {
    const groups = item.children.filter(id => page.nodes[id]?.kind === 'box');
    if (!groups.length) return null;
    return (
      <div className="group">
        <Label text="Групи всередині" />
        <div className="inside">{groups.map(id => <button type="button" className="plain" key={id} onClick={() => select(id)} onPointerEnter={() => set({ hover: id })} onPointerLeave={() => set({ hover: null })}>{kindName(page, id)}</button>)}</div>
      </div>
    );
  }

  function background(item: BoxNode) {
    return (
      <Background key={item.id} look={look} top={top} onTone={tone => give({ fill: undefined, tone })} onFill={fill => give({ fill, tone: undefined }, 'fill')}>
        <PhotoButton label={item.photo ? 'Замінити фото на тлі' : 'Фото на тлі'} onPick={photo => patch(item.id, { photo })} />
        {item.photo && <button type="button" className="link" onClick={() => patch(item.id, { photo: undefined })}>Прибрати фото</button>}
      </Background>
    );
  }
}

const tones: Record<Tone, string> = { page: 'Звичайне', tint: 'Відтінок', accent: 'Акцент', dark: 'Контраст' };

/** Тло показуємо самими кольорами. Назва вибраного стоїть поруч словом: за самим кольором його впізнає не кожен. */
function Background({ look, top, onTone, onFill, children }: { look: Look; top: boolean; onTone: (tone: Tone | undefined) => void; onFill: (fill: string) => void; children: ReactNode }) {
  const { page: { theme } } = useEditor();
  const [open, setOpen] = useState(false);
  const paint: Record<Tone, string> = { page: theme.bg, tint: theme.tint, accent: theme.accent, dark: theme.ink };
  // Секція без тла й секція з тлом сторінки однакові, тому «Без» є лише в групи.
  const now = look.fill ? null : look.tone ?? (top ? 'page' : null);
  const name = look.fill ? look.fill : now ? tones[now] : 'Без тла';
  return (
    <div className="group" role="group" aria-label="Тло">
      <h3>Тло<span>{name}</span></h3>
      <div className="tones">
        {!top && <button type="button" data-none="" aria-label="Без тла" title="Без тла" aria-pressed={!look.fill && !look.tone} onClick={() => { setOpen(false); onTone(undefined); }} />}
        {(Object.keys(tones) as Tone[]).map(tone => <button type="button" key={tone} style={{ background: paint[tone] }} aria-label={tones[tone]} title={tones[tone]} aria-pressed={now === tone} onClick={() => { setOpen(false); onTone(top && tone === 'page' ? undefined : tone); }} />)}
        <button type="button" data-own="" style={look.fill ? { background: look.fill } : undefined} aria-label="Свій колір" title="Свій колір" aria-pressed={!!look.fill} aria-expanded={open} onClick={() => setOpen(!open)}><Icon name={open || look.fill ? 'open' : 'plus'} size={16} /></button>
      </div>
      {open && <Palette label="Свій колір тла" value={look.fill} onChange={onFill} />}
      {children}
    </div>
  );
}

/** Одне поле на все: телефон, пошту й сайт розпізнаємо самі. Секцію вибирають зі списку. */
function LinkField({ value, must, onChange }: { value: string; must?: boolean; onChange: (link: string) => void }) {
  const { page } = useEditor();
  const root = page.nodes[ROOT] as BoxNode;
  const inside = value.startsWith('#');
  const wrong = value.trim() && !href(page, value);
  return (
    <div className="group">
      <Field label="Куди веде" value={inside ? '' : value} hint={inside ? 'До секції нижче' : 'Сайт, пошта або телефон'} onChange={onChange}
        note={wrong ? (inside ? 'Цієї секції вже немає. Виберіть іншу.' : 'Не схоже на сайт, пошту чи телефон. Перевірте.') : must && !value ? 'Поки нікуди не веде.' : undefined} />
      <Pick label="або до секції" value={inside && !wrong ? value : ''} options={{ '': '—', ...Object.fromEntries(root.children.map(id => [`#${id}`, titleOf(page, id)])) }} onChange={onChange} />
    </div>
  );
}

function PhotoButton({ label, onPick }: { label: string; onPick: (src: string) => void }) {
  return <label className="plain is-file"><Icon name="image" size={18} />{label}<PhotoInput onPick={onPick} /></label>;
}

const Bars = ({ kind }: { kind: Layout }) => <span className="bars" data-kind={kind} aria-hidden="true"><i /><i /><i />{kind === 'grid' && <i />}</span>;
