import { useState, type ReactNode } from 'react';
import { alignOf, roleSize, stuckId } from '../core/css';
import { href, iconOf, kindName, padSides, roles, ROOT, smallSizes, titleOf, type BoxNode, type ImageNode, type Layout, type Look, type Node, type Role, type Step, type TextNode, type Tone } from '../core/model';
import { evenCols, isTop, parentOf } from '../core/ops';
import { Photos } from './Photos';
import { Check, Choice, Field, Label, More, PhotoInput, Pick } from './controls';
import { Icon } from './Icon';
import { Icons } from './Icons';
import { Palette } from './Palette';
import { currentLook, group, hide, patch, resetPhone, select, set, setLook, ungroup, useEditor } from './store';

const steps = { 0: 'Без', 1: 'S', 2: 'M', 3: 'L', 4: 'XL' };
const aligns = { start: 'Ліворуч', center: 'Центр', end: 'Праворуч' };
const corners = { theme: 'Тема', none: 'Прямі', s: 'S', m: 'M', l: 'L' };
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
        <Choice label="Вигляд" value={look.button ?? 'main'} options={{ main: 'Головна', soft: 'М’яка', outline: 'З рамкою', link: 'Текстом' }} onChange={button => give({ button: button === 'main' ? undefined : button })} />
        {size()}
        {align()}
        {look.button !== 'link' && round({ full: 'Круглі' })}
        {spacing()}
        <More changed={!!look.hidden}>{rest()}</More>
      </>;
      case 'line': return <>{size()}{look.size && align()}{spacing()}<More changed={!!look.hidden}>{rest()}</More></>;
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
      <Choice label="Перелік" value={item.list ?? 'none'} options={{ none: 'Ні', bullet: '• Крапки', number: '1. Числа', check: '✓ Галочки' }} onChange={list => patch(item.id, { list: list === 'none' ? undefined : list })} />
      {spacing()}
      <More changed={!!look.size || !!look.hidden}>{size()}{rest()}</More>
    </>;
  }

  function iconSettings(item: ImageNode) {
    return <>
      <div className="group"><Label text="Значок" /><Icons node={item} /></div>
      <PhotoButton label="Взяти фото замість значка" onPick={src => patch(item.id, { src, alt: '' })} />
      <Choice label="Тло значка" value={look.plate ? 'plate' : 'none'} options={{ none: 'Без тла', plate: 'Плашка' }} onChange={plate => give({ plate: plate === 'plate' || undefined })} />
      {look.plate ? <>{round({ full: 'Коло' })}{outline()}</>
        : <Choice label="Колір" value={look.color ?? 'usual'} options={{ usual: 'Звичайний', muted: 'Тихий', accent: 'Акцент' }} onChange={color => give({ color: color === 'usual' ? undefined : color })} />}
      {size()}
      {align()}
      {spacing()}
      <More changed={!!item.link || !!item.alt || !!look.hidden}>
        <LinkField value={item.link} onChange={link => patch(item.id, { link }, 'link')} />
        <Field label="Що означає значок" value={item.alt} hint="Для тих, хто слухає сторінку" onChange={alt => patch(item.id, { alt }, 'alt')} />
        {rest()}
      </More>
    </>;
  }

  function imageSettings(item: ImageNode) {
    if (iconOf(item)) return iconSettings(item);
    return <>
      <Photos key={item.id} item={item} crop={!!look.ratio || look.round === 'full'} />
      {!item.slides?.length && <More title="Значок замість фото" changed={false}><Icons node={item} /></More>}
      {look.round !== 'full' && <Choice label="Форма" value={look.ratio ?? 'own'} reset={back('ratio')} options={{ own: 'Своя', square: '1:1', landscape: '4:3', wide: '16:9', portrait: '3:4' }} onChange={ratio => give({ ratio: ratio === 'own' ? undefined : ratio })} />}
      {size()}
      {look.size && align()}
      {round({ full: 'Коло' })}
      {outline()}
      {spacing()}
      <More changed={!!item.link || !!look.hidden}><LinkField value={item.link} onChange={link => patch(item.id, { link }, 'link')} />{rest()}</More>
    </>;
  }

  function sectionSettings(item: BoxNode) {
    const stuck = stuckId(page, device);
    const first = (parent as BoxNode).children[0] === item.id;
    // Закріпити можна лише одну секцію й не вищу за вміст, тож іншим цього не пропонуємо.
    const pin = !look.height && (!stuck || stuck === item.id) && <Check label={device === 'phone' ? 'Закріпити вгорі на телефоні' : 'Закріпити вгорі'} value={!!look.stick} onChange={stick => give({ stick: device === 'phone' ? stick : stick || undefined })} />;
    return <>
      {first && pin}
      {background(item)}
      {height()}
      {look.height && valign()}
      <Choice label="Ширина вмісту" value={look.width ?? 'normal'} options={{ narrow: 'Вузько', normal: 'Звичайно', wide: 'Широко', full: 'До країв' }} onChange={width => give({ width: width === 'normal' ? undefined : width })} />
      {align()}
      {pad('Відступ угорі й унизу', 3)}
      {step('Відстань між елементами', 'gap', 2)}
      {inside(item)}
      {layout(item)}
      {!look.height && look.layout === 'grid' && valign()}
      {spacing()}
      <More changed={!!look.reverse || !!look.divider || !!item.name || !!look.hidden || (!first && !!look.stick)}>
        {!first && pin}
        <Check label="Лінія під секцією" value={!!look.divider} onChange={divider => give({ divider: divider || undefined })} />
        {order()}{name(item)}{rest()}
      </More>
    </>;
  }

  function groupSettings(item: BoxNode) {
    return <>
      {layout(item)}
      {step('Відстань між елементами', 'gap', 2)}
      {align()}
      {(look.layout === 'row' || look.layout === 'grid' || look.height) && valign()}
      {background(item)}
      {outline()}
      {(look.border || look.tone || look.fill || item.photo) && round(look.size === 'fit' || look.round === 'full' ? { full: 'Круглі' } : {})}
      {pad('Відступ усередині', 0)}
      {inside(item)}
      {spacing()}
      <More changed={!!look.size || !!look.height || !!look.reverse || !!item.name || !!look.hidden}>{size()}{height()}{order()}{name(item)}{rest()}</More>
    </>;
  }

  function round(extra: { full?: string }) {
    return <Choice label="Кути" value={look.round ?? 'theme'} options={{ ...corners, ...extra }} onChange={value => give({ round: value === 'theme' ? undefined : value as Look['round'] })} />;
  }

  function outline() {
    return <>
      <Choice label="Обводка" value={look.border === 'thick' ? 'thick' : look.border ? 'thin' : 'none'} options={{ none: 'Без', thin: 'Тонка', thick: 'Товста' }}
        onChange={value => give({ border: value === 'none' ? undefined : value === 'thick' ? 'thick' : true, ...(value === 'none' ? { stroke: undefined } : {}) })} />
      {look.border && <Choice label="Колір обводки" value={look.stroke ?? 'line'} options={{ line: 'Тихий', ink: 'Як текст', accent: 'Акцент' }} onChange={value => give({ stroke: value === 'line' ? undefined : value })} />}
    </>;
  }

  /** Спільний відступ скидає окремі боки: інакше натиснули б його, а на сторінці нічого не змінилося б. */
  function pad(label: string, usual: Step) {
    const apart = padSides.some(key => look[key] !== undefined && look[key] !== (look.pad ?? usual));
    return <Choice label={label} value={apart ? undefined : String(look.pad ?? usual)} reset={back('pad', ...padSides)} options={steps}
      onChange={value => give({ pad: Number(value) as Step, padTop: undefined, padBottom: undefined, padSide: undefined })} />;
  }

  function spacing() {
    const box = node!.kind === 'box';
    const whole = look.pad ?? (top ? 3 : 0);
    const changed = !!look.above || !!look.below || (box && padSides.some(key => look[key] !== undefined));
    return <More title={top ? 'Верх і низ окремо' : 'Точні відступи'} changed={changed}>
      {!top && <>{step('Додати місце зверху', 'above', 0)}{step('Додати місце знизу', 'below', 0)}</>}
      {box && <>
        {step(top ? 'Відступ угорі' : 'Усередині вгорі', 'padTop', whole)}
        {step(top ? 'Відступ унизу' : 'Усередині внизу', 'padBottom', whole)}
        {!top && step('Усередині з боків', 'padSide', whole)}
      </>}
    </More>;
  }

  function step(label: string, key: 'gap' | 'above' | 'below' | typeof padSides[number], usual: Step) {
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

  /** Без вибору кнопка й те, що стоїть у рядку, займають місце за вмістом, решта — усю ширину. */
  function size() {
    const { kind } = node!;
    const icon = kind === 'image' && !!iconOf(node as ImageNode);
    const wide = kind === 'image' || kind === 'line';
    const natural = icon ? 'm' : kind === 'button' || (inRow && !wide) ? 'fit' : 'full';
    const options: Record<string, string> = {
      ...(kind === 'image' ? { s: 'S', m: 'M', l: 'L', xl: 'XL' } : {}),
      ...(wide || (kind === 'text' && !inRow) ? {} : { fit: 'За вмістом' }),
      ...(icon ? {} : { p25: '¼', p50: '½', p75: '¾', full: inRow && !wide ? 'Решта' : 'Уся' }),
    };
    const now = typeof look.size === 'number' ? `p${look.size}` : look.size;
    return <Choice label={kind === 'image' ? 'Розмір' : 'Ширина'} value={now && now in options ? now : natural} reset={back('size')} options={options}
      onChange={value => give({ size: value === natural ? undefined : value in smallSizes || value === 'fit' || value === 'full' ? value as Look['size'] : Number(value.slice(1)) as Look['size'] })} />;
  }

  function height() {
    return <Choice label="Висота" value={look.height ?? 'auto'} reset={back('height')} options={{ auto: 'За вмістом', half: 'Пів екрана', screen: 'Екран' }} onChange={value => give({ height: value === 'auto' ? undefined : value })} />;
  }

  function valign() {
    const grid = look.layout === 'grid';
    return <Choice label="По висоті" value={look.valign ?? (grid && !look.height ? 'start' : 'center')} reset={back('valign')} options={{ start: 'Угорі', center: 'Центр', end: 'Унизу', ...(grid ? { stretch: 'Рівні' } : look.layout === 'row' ? { baseline: 'За рядком' } : {}) }} onChange={value => give({ valign: value })} />;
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
        onChange={(next: Layout) => give({ layout: next, ...(look.valign === 'stretch' || look.valign === 'baseline' ? { valign: undefined } : {}), ...(next === 'grid' && !(item.look.cols && item.look.cols.length > 1) ? { cols: evenCols(Math.min(3, Math.max(2, item.children.length))) } : {}) })} />
      {now === 'row' && <Choice label="Коли тісно" value={look.keep ? 'keep' : 'wrap'} reset={back('keep')} options={{ wrap: 'Переносити', keep: 'Тримати в ряд' }} onChange={value => give({ keep: value === 'keep' || (device === 'phone' ? false : undefined) })} />}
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
