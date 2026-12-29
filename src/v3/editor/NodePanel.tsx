import { useState, type ReactNode } from 'react';
import { buttonPaint, colorsAt, elementInk, menuFor } from '../core/appearance';
import { fonts, readable } from '../core/theme';
import { pageFrame } from './drag';
import { alignOf, roleSize, stuckId } from '../core/css';
import { button, headerParts, href, iconOf, kindName, padSides, roles, ROOT, smallSizes, titleOf, type BoxNode, type Layout, type Look, type Node, type Role, type Step, type Tone } from '../core/model';
import { evenCols, isTop, parentOf } from '../core/ops';
import { Photos } from './Photos';
import { Check, Choice, Field, Label, More, PhotoInput, Pick } from './controls';
import { Icon } from './Icon';
import { Icons } from './Icons';
import { ColorField, ColorGroup, Palette } from './Palette';
import { add, compact, currentLook, group, hide, patch, resetPhone, select, set, setLook, ungroup, useEditor } from './store';

type Tab = 'content' | 'style' | 'layout';
const fontNames = Object.fromEntries(Object.entries(fonts).map(([key, font]) => [key, font.name]));
const steps = { 0: 'Без', 1: 'S', 2: 'M', 3: 'L', 4: 'XL' };
const aligns = { start: 'Ліворуч', center: 'Центр', end: 'Праворуч' };
const corners = { theme: 'Тема', none: 'Прямі', s: 'S', m: 'M', l: 'L' };
const splits: number[][] = [[1, 2], [2, 1], [1, 3], [3, 1]];

/** У кожного елемента однаковий поділ на вміст, оформлення й розташування. */
export function NodePanel() {
  const { page, selected, device } = useEditor();
  const [active, setActive] = useState<Tab>('content');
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

  const tab = node.kind === 'line' && active === 'content' ? 'style' : active;
  const colors = colorsAt(page, parent, device);
  const header = headerParts(page, node);
  const menu = menuFor(page, parent);
  const tabs = { content: 'Вміст', style: 'Вигляд', layout: 'Розташування' };
  return <>
    <div className="property-tabs" role="group" aria-label="Налаштування елемента">
      {(Object.keys(tabs) as Tab[]).map(key => key === 'content' && node.kind === 'line' ? null :
        <button key={key} type="button" aria-pressed={tab === key} onClick={event => {
          setActive(key);
          event.currentTarget.closest('.panel-body')?.scrollTo(0, 0);
        }}>{tabs[key]}</button>)}
    </div>
    {look.hidden && <p className="lead is-note"><Icon name="hidden" size={16} /><span>{device === 'phone' ? 'Сховано на телефоні.' : 'Сховано на сторінці.'} <button type="button" className="link" onClick={() => hide(node.id, false)}>Показати</button></span></p>}
    <ColorGroup key={tab}>
      {tab === 'content' ? content(node) : tab === 'style' ? style(node) : position(node)}
    </ColorGroup>
    {device === 'phone' && tab !== 'content' && <p className="hint device-tip"><Icon name="phone" size={16} />Позначені зміни діють лише на телефоні</p>}
  </>;

  function content(item: Node): ReactNode {
    switch (item.kind) {
      case 'button': return <>
        <Field label="Напис на кнопці" value={item.label} onChange={label => patch(item.id, { label }, 'label')} />
        <LinkField value={item.link} must onChange={link => patch(item.id, { link }, 'link')} />
        {menu && <button type="button" className="link" onClick={() => select(menu.section.id, 'panel')}>Налаштувати меню шапки</button>}
      </>;
      case 'text': return <>
        <button type="button" className="plain write" onClick={() => {
          if (compact.matches) set({ panelOpen: false });
          const field = pageFrame()?.contentDocument?.getElementById(item.id);
          field?.ownerDocument.defaultView?.focus();
          field?.focus();
        }}><Icon name="text" />Редагувати текст на сторінці</button>
        <Pick label="Тип тексту" value={item.role} options={roles} onChange={role => patch(item.id, { role: role as Role })} />
        <Choice label="Перелік" value={item.list ?? 'none'} options={{ none: 'Ні', bullet: '• Крапки', number: '1. Числа', check: '✓ Галочки' }} onChange={list => patch(item.id, { list: list === 'none' ? undefined : list })} />
      </>;
      case 'image': return <>
        {iconOf(item) ? <>
          <Icons node={item} />
          <Field label="Що означає значок" value={item.alt} hint="Для тих, хто слухає сторінку" onChange={alt => patch(item.id, { alt }, 'alt')} />
          <PhotoButton label="Взяти фото замість значка" onPick={src => patch(item.id, { src, alt: '' })} />
        </> : <>
          <Photos item={item} crop={!!look.ratio || look.round === 'full'} />
          {!item.slides?.length && <More title="Значок замість фото" changed={false}><Icons node={item} /></More>}
        </>}
        <LinkField value={item.link} onChange={link => patch(item.id, { link }, 'link')} />
      </>;
      case 'box': return <>
        {header && <>
          <Check label="Згортати меню на телефоні" value={look.menu !== false} onChange={menu => give({ menu })} />
          <div className="group">
            <Label text="Пункти меню" />
            <div className="nav-list">
              {header.nav.children.map(id => <button type="button" key={id} onClick={() => select(id, 'panel')}>{titleOf(page, id)}<Icon name="open" size={16} /></button>)}
              <button type="button" onClick={() => add(button('Новий пункт', '', { button: 'link' }), { parent: header.nav.id, index: header.nav.children.length })}><Icon name="plus" size={18} />Додати пункт</button>
            </div>
          </div>
        </>}
        {inside(item)}
        {name(item)}
      </>;
      case 'line': return null;
    }
  }

  function style(item: Node): ReactNode {
    switch (item.kind) {
      case 'button': return buttonSettings();
      case 'text': return <>
        {ink('Колір тексту')}
        {typography(roleSize[item.role])}
      </>;
      case 'image': {
        const icon = !!iconOf(item);
        return <>
          {icon ? <>
            {ink('Колір значка')}
            <Choice label="Тло значка" value={look.plate ? 'plate' : 'none'} options={{ none: 'Без тла', plate: 'Плашка' }} onChange={plate => give({ plate: plate === 'plate' || undefined })} />
            {look.plate && <ColorField label="Колір тла" value={look.fill} shown={look.fill ?? colors['--soft']} onChange={fill => give({ fill }, 'fill')} />}
          </> : look.round !== 'full' && <Choice label="Форма" value={look.ratio ?? 'own'} reset={back('ratio')} options={{ own: 'Своя', square: '1:1', landscape: '4:3', wide: '16:9', portrait: '3:4' }} onChange={ratio => give({ ratio: ratio === 'own' ? undefined : ratio })} />}
          {size()}
          {(!icon || look.plate || look.border) && <>{round({ full: 'Коло' })}{outline()}</>}
          {shadow()}
        </>;
      }
      case 'line': return <>
        <ColorField label="Колір лінії" value={look.ink} shown={look.ink ?? colors['--line']} onChange={ink => give({ ink }, 'ink')} />
        <Choice label="Товщина" value={look.border === 'thick' ? 'thick' : 'thin'} options={{ thin: 'Тонка', thick: 'Товста' }} onChange={value => give({ border: value === 'thick' ? 'thick' : undefined })} />
      </>;
      case 'box': return <>
        {background(item)}
        {header?.enabled && <>
          <Label text="Меню на телефоні" />
          <ColorField label="Тло меню" value={look.menuFill} shown={colorsAt(page, header.nav, 'phone')['--bg']} onChange={menuFill => give({ menuFill }, 'menuFill')} />
          <ColorField label="Значок меню" value={look.menuInk} shown={menuInk(header.row)} onChange={menuInk => give({ menuInk }, 'menuInk')} />
        </>}
        {top ? <>
          <Check label="Лінія під секцією" value={!!look.divider} onChange={divider => give({ divider: divider || undefined })} />
          {look.divider && edge(colorsAt(page, item, device)['--line'])}
        </> : <>{outline()}{round({ full: 'Круглі' })}{shadow()}</>}
      </>;
    }
  }

  function position(item: Node) {
    const stuck = stuckId(page, device);
    return <>
      {item.kind === 'box' ? <>
        {top && !look.height && (!stuck || stuck === item.id) && <Check label={device === 'phone' ? 'Закріпити вгорі на телефоні' : 'Закріпити вгорі'} value={!!look.stick} onChange={stick => give({ stick: device === 'phone' ? stick : stick || undefined })} />}
        {layout(item)}
        {step('Відстань між елементами', 'gap', 2)}
        {align()}
        {(look.layout === 'row' || look.layout === 'grid' || look.height) && valign()}
        {top ? <Choice label="Ширина вмісту" value={look.width ?? 'normal'} options={{ narrow: 'Вузько', normal: 'Звичайно', wide: 'Широко', full: 'До країв' }} onChange={width => give({ width: width === 'normal' ? undefined : width })} /> : size()}
        {height()}
        {pad(top ? 'Відступ угорі й унизу' : 'Відступ усередині', top ? 3 : 0)}
        {order()}
      </> : <>
        {item.kind !== 'image' && size()}
        {align()}
        {item.kind === 'button' && pad('Відступ усередині', look.button === 'link' ? 0 : 2)}
      </>}
      {spacing()}
      {rest()}
    </>;
  }

  function menuInk(row: BoxNode) {
    const colors = colorsAt(page, row, 'phone');
    return readable(look.menuInk ?? colors['--fg'], colors['--bg']);
  }

  function ink(label: string) {
    return <div className="group">
      <ColorField label={label} value={look.ink} shown={elementInk(look, colors)} onChange={ink => give({ ink }, 'ink')} />
      {!look.plate && <Choice label="З теми" value={look.ink ? undefined : look.color ?? 'usual'} options={{ usual: 'Звичайний', muted: 'Тихий', accent: 'Акцент' }} onChange={color => give({ ink: undefined, color: color === 'usual' ? undefined : color })} />}
    </div>;
  }

  function typography(usual: number) {
    return <>
      <Pick label="Шрифт" value={look.font ?? ''} options={{ '': 'Як на сторінці', ...fontNames }} onChange={font => give({ font: font as Look['font'] || undefined })} />
      <Choice label="Розмір тексту" value={String(look.textSize ?? usual)} reset={back('textSize')} options={{ 0: 'XS', 1: 'S', 2: 'M', 3: 'L', 4: 'XL', 5: '2XL', 6: '3XL' }}
        onChange={value => give({ textSize: Number(value) === usual && device === 'desktop' ? undefined : Number(value) as Look['textSize'] })} />
    </>;
  }

  function buttonSettings() {
    const paint = buttonPaint(look, colors);
    const styles = { main: 'З тлом', soft: 'М’яка', outline: 'Рамка', link: 'Текст' } as const;
    const custom = !!(look.opacity !== undefined || look.border !== undefined || look.underline !== undefined);
    return <>
      <div className="styles" role="group" aria-label="Швидкі стилі">
        {(Object.keys(styles) as (keyof typeof styles)[]).map(key => <button type="button" key={key} aria-pressed={!custom && key === (look.button ?? 'main')}
          onClick={() => give({ button: key === 'main' ? undefined : key, opacity: undefined, border: undefined, underline: undefined })}>
          <span data-style={key}>{styles[key]}</span>
        </button>)}
      </div>
      <ColorField label="Колір тексту" value={look.ink} shown={paint.ink} onChange={ink => give({ ink }, 'ink')} />
      <ColorField label="Колір тла" value={look.fill} shown={paint.fill} onChange={fill => give({ fill, opacity: !paint.opacity && fill ? 100 : look.opacity }, 'fill')} />
      <div className="opacity">
        <label>Прозорість тла <span>{100 - paint.opacity}%</span>
          <input type="range" min="0" max="100" value={100 - paint.opacity} aria-label="Прозорість тла" aria-valuetext={100 - paint.opacity + '%'} onChange={event => give({ opacity: 100 - Number(event.target.value) }, 'opacity')} />
        </label>
        <Check label="Без тла" value={!paint.opacity} onChange={none => give({ opacity: none ? 0 : 100 })} />
      </div>
      <Check label="Підкреслення" value={paint.underline} onChange={underline => give({ underline })} />
      {paint.underline && <ColorField label="Колір підкреслення" value={look.underlineColor} shown={look.underlineColor ?? paint.ink} onChange={underlineColor => give({ underlineColor }, 'underlineColor')} />}
      <More title="Шрифт і розмір тексту" changed={!!look.font || look.textSize !== undefined}>{typography(1)}</More>
      <More title="Рамка й кути" changed={!!paint.border || !!look.round}>{outline(paint.border, paint.edge)}{round({ full: 'Круглі' })}</More>
      {shadow()}
    </>;
  }

  function shadow() {
    return <Check label="Тінь" value={!!look.shadow} onChange={shadow => give({ shadow: shadow || undefined })} />;
  }

  function edge(shown: string) {
    return <ColorField label="Колір лінії" value={look.edgeColor} shown={look.edgeColor ?? shown} onChange={edgeColor => give({ edgeColor }, 'edgeColor')} />;
  }

  function round(extra: { full?: string }) {
    return <Choice label="Кути" value={look.round ?? 'theme'} options={{ ...corners, ...extra }} onChange={value => give({ round: value === 'theme' ? undefined : value as Look['round'] })} />;
  }

  function outline(border = look.border, buttonEdge?: string) {
    const base = node?.kind === 'box' ? colorsAt(page, node, device) : colors;
    const line = look.stroke === 'ink' ? base['--fg'] : look.stroke === 'accent' ? base['--hot'] : base['--line'];
    return <>
      <Choice label="Рамка" value={border === 'thick' ? 'thick' : border ? 'thin' : 'none'} options={{ none: 'Без', thin: 'Тонка', thick: 'Товста' }}
        onChange={value => give({ border: value === 'thick' ? 'thick' : value === 'thin' })} />
      {border && <ColorField label="Колір рамки" value={look.edgeColor} shown={look.edgeColor ?? buttonEdge ?? line} onChange={edgeColor => give({ edgeColor }, 'edgeColor')} />}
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
    const icon = node?.kind === 'image' && !!iconOf(node);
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

  /** Звідси можна вибрати навіть групу, якої без тла чи рамки на сторінці не видно. */
  function inside(item: BoxNode) {
    if (!item.children.length) return null;
    return (
      <div className="group">
        <Label text="Елементи всередині" />
        <div className="inside">{item.children.map(id => <button type="button" className="plain" key={id} onClick={() => select(id)} onPointerEnter={() => set({ hover: id })} onPointerLeave={() => set({ hover: null })}>{page.nodes[id]?.kind === 'box' ? kindName(page, id) : titleOf(page, id)}</button>)}</div>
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
      {open && <Palette showTheme={false} label="Свій колір тла" value={look.fill} onChange={onFill} />}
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
