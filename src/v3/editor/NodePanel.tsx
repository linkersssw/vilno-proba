import { useState, type ReactNode } from 'react';
import { behind, buttonPaint, colorsAt, elementInk, menuFor } from '../core/appearance';
import { fonts, readable } from '../core/theme';
import { pageFrame } from './drag';
import { alignOf, roleSize, stuckId } from '../core/css';
import { hasZones, lanesOf, zoneMenu, zoneOf, type Zone, button, headerParts, href, iconOf, kindName, padSides, roles, ROOT, smallSizes, titleOf, type BoxNode, type Layout, type Look, type Node, type Role, type Step, type Tone } from '../core/model';
import { simplifyHeader, evenCols, isTop, parentOf } from '../core/ops';
import { Photos } from './Photos';
import { Category, Check, Choice, Field, Label, More, PhotoInput, Pick } from './controls';
import { Icon } from './Icon';
import { Icons } from './Icons';
import { ColorField, ColorGroup, Palette } from './Palette';
import { add, change, undo, note, copyStyle, library, lock, lockedAt, pasteStyle, placeSelection, saveComponent, showPanel, compact, currentLook, group, hide, patch, resetPhone, select, set, setLook, ungroup, useEditor } from './store';


const fontNames = Object.fromEntries(Object.entries(fonts).map(([key, font]) => [key, font.name]));
const steps = { 0: 'Без', 1: 'S', 2: 'M', 3: 'L', 4: 'XL' };
const aligns = { start: 'Ліворуч', center: 'Центр', end: 'Праворуч' };
const corners = { theme: 'Тема', none: 'Прямі', s: 'S', m: 'M', l: 'L' };
const splits: number[][] = [[3, 7], [1, 2], [2, 1], [1, 3], [3, 1]];

/** У кожного елемента однаковий поділ на вміст, оформлення й розташування. */
export function NodePanel() {
  const { page, selected, device, extra, style: copied } = useEditor();
  const node = selected ? page.nodes[selected] : undefined;
  if (!node) return <>
    <p className="lead">Виберіть текст, фото або інший елемент на сторінці, щоб змінити його.</p>
    <button type="button" className="plain" onClick={() => showPanel('tree')}><Icon name="tree" />Вибрати з переліку</button>
  </>;
  const look = currentLook(node);
  const top = isTop(page, node.id);
  const parent = parentOf(page, node.id)!;
  const inRow = !top && (['row', 'zones'].includes(currentLook(parent).layout ?? '') ||
    node.kind === 'button' && (look.inline ?? parent.look.layout === 'columns'));
  const locked = lockedAt(node.id);
  if (locked) return <>
    <p className="lead">«{titleOf(page, locked)}» заблоковано.</p>
    <button type="button" className="plain" onClick={() => lock(locked)}><Icon name="unlock" />Розблокувати</button>
  </>;
  const zones = !top && hasZones(parent.look);
  const ids = [node.id, ...extra];
  const sameKind = ids.every(id => page.nodes[id]?.kind === node.kind);
  const canPaste = sameKind && copied?.kind === node.kind;
  const zone = zoneOf(parent, node);
  const zoneChoice = zones && <Choice<Zone> label={parent.look.layout === 'zones' ? 'Зона' : 'Колонка'}
    options={lanesOf(parent.look).length === 2 ? { start: 'Ліва', end: 'Права' } : aligns}
    value={ids.every(id => zoneOf(parent, page.nodes[id]!) === zone) ? zone : undefined}
    onChange={placeSelection} />;
  if (extra.length) return <>
    <p className="lead">Вибрано елементів — {ids.length}</p>
    {zoneChoice}
    <div className="group is-actions">
      <button type="button" className="plain" onClick={group}><Icon name="out" />Згрупувати</button>
      {canPaste && <button type="button" className="plain" onClick={pasteStyle}>Застосувати стиль</button>}
      <button type="button" className="plain" onClick={() => set({ extra: [] })}>Скасувати вибір</button>
    </div>
  </>;
  const give = (value: Look, tag?: string) => setLook(node.id, value, tag);
  /** Чи інакше це на телефоні. Якщо так, поруч із назвою є «Як на комп’ютері». */
  const back = (...keys: (keyof Look)[]) => {
    if (device !== 'phone') return undefined;
    return keys.some(key => node.phone && key in node.phone) ? () => resetPhone(node.id, keys) : false;
  };

  const colors = behind(page, parent, node.id, device);
  const header = headerParts(page, node);
  const flat = zoneMenu(page, node);
  const menu = menuFor(page, parent);
  const box = node.kind === 'box';
  const stuck = stuckId(page, device);
  const free = !top && currentLook(parent).layout === 'free';
  const hasMenu = header || flat || top && look.layout === 'zones';
  const buttonStyle = node.kind === 'button' && buttonPaint(look, colors);
  const inline = node.kind === 'button' && (parent.look.layout === 'columns' || (parent.look.layout ?? 'column') === 'column');
  const effects = { '': 'Без ефекту', lift: 'Підняти', grow: 'Збільшити', shrink: 'Зменшити', shadow: 'Додати тінь' };
  return <ColorGroup>
    {look.hidden && <p className="lead is-note"><Icon name="hidden" size={16} /><span>{device === 'phone' ? 'Сховано на телефоні.' : 'Сховано на сторінці.'} <button type="button" className="link" onClick={() => hide(node.id, false)}>Показати</button></span></p>}
    {device === 'phone' && <p className="hint device-tip"><Icon name="phone" size={16} />Позначені зміни діють лише на телефоні</p>}
    {node.kind !== 'line' && !box && <Category title="Вміст" open>{content(node)}</Category>}
    {hasMenu && <Category title="Меню на телефоні" open={!!header || !!flat}>{navigation()}</Category>}
    {(box || zones || !inRow || inline) && <Category title={box ? 'Компонування' : 'Розташування'} open>
      {zoneChoice}
      {free && <>
        <Choice label="Місце в секції" value={String(look.cell ?? 0)}
          options={Object.fromEntries(['↖', '↑', '↗', '←', '●', '→', '↙', '↓', '↘'].map((symbol, i) => [i + 1, symbol]))}
          titles={Object.fromEntries(['Угорі ліворуч', 'Угорі по центру', 'Угорі праворуч', 'Зліва', 'По центру', 'Справа', 'Унизу ліворуч', 'Унизу по центру', 'Унизу праворуч'].map((title, i) => [i + 1, title]))}
          onChange={value => give({ cell: Number(value) })} />
        {look.cell && <button type="button" className="link" onClick={() => give({ cell: undefined })}>Розмістити автоматично</button>}
      </>}
      {box && <>
        {layout(node)}
        {step('Проміжок', 'gap', 2)}
      </>}
      {look.layout !== 'zones' && align()}
      {box && (look.layout === 'row' || look.layout === 'grid' || hasZones(look) || look.height) && valign()}
      {inline && <Check label="В один ряд із сусідніми кнопками" value={look.inline ?? parent.look.layout === 'columns'} onChange={inline => give({ inline })} />}
      {box && !hasZones(look) && order()}
      {top && !look.height && (!stuck || stuck === node.id) && <Check label={device === 'phone' ? 'Закріпити вгорі на телефоні' : 'Закріпити вгорі'} value={!!look.stick} onChange={stick => give({ stick: device === 'phone' ? stick : stick || undefined })} />}
    </Category>}
    <Category title="Розміри й відступи" open={box || node.kind === 'image'}>
      {top ? <Pick label="Ширина вмісту" value={look.width ?? ''} options={{ '': 'Як на сторінці', narrow: 'Вузько', normal: 'Звичайно', wide: 'Широко', full: 'До країв' }} onChange={width => give({ width: width as Look['width'] || undefined })} /> : size()}
      {box && <>{height()}{pad(top ? 'Відступ угорі й унизу' : 'Відступ усередині', top ? 3 : 0)}</>}
      {node.kind === 'button' && pad('Відступ усередині', look.button === 'link' ? 0 : 2)}
      {!top && node.kind !== 'line' && node.kind !== 'image' && <More title="Фіксована ширина" changed={!!look.fixed}>
        <Choice label="Розмір" value={look.fixed ?? 'none'} reset={back('fixed')} options={{ none: 'Авто', s: 'S', m: 'M', l: 'L' }} onChange={v => give({ fixed: v === 'none' ? undefined : v })} />
      </More>}
      {spacing()}
    </Category>
    {(node.kind === 'text' || node.kind === 'button') && <Category title="Типографіка" open={node.kind === 'text'}>
      {typography(node.kind === 'text' ? roleSize[node.role] : 1)}
      {node.kind === 'text' ? ink('Колір тексту') : buttonStyle && <ColorField label="Колір тексту" value={look.ink} shown={buttonStyle.ink} onChange={ink => give({ ink }, 'ink')} />}
    </Category>}
    {node.kind !== 'text' && <Category title={box ? 'Тло' : node.kind === 'button' ? 'Стиль і заливка' : 'Вигляд'} open>{style(node)}</Category>}
    {!top && node.kind !== 'line' && node.kind !== 'text' && <Category title="Обведення й кути" badge={look.border ? 'Є рамка' : undefined}>
      {buttonStyle ? outline(buttonStyle.border, buttonStyle.edge) : outline()}
      {round({ full: node.kind === 'image' ? 'Коло' : 'Круглі' })}
    </Category>}
    <Category title="Ефекти й анімація" badge={look.shadow || look.entrance || look.press || look.hover ? 'Активні' : undefined}>
      {shadow()}
      <Choice label="Поява" options={{ none: 'Без', fade: 'Плавно', rise: 'Вгору', zoom: 'Зум' }} value={look.entrance ?? 'none'}
        onChange={entrance => give({ entrance: entrance === 'none' ? undefined : entrance })} />
      {look.entrance && <Choice label="Швидкість" options={{ slow: 'Повільно', normal: 'Звично', fast: 'Швидко' }} value={look.speed ?? 'normal'} onChange={speed => give({ speed: speed === 'normal' ? undefined : speed })} />}
      <div className="pair">
        <Pick label="Наведення" options={effects} value={look.hover ?? ''} onChange={value => give({ hover: value as Look['hover'] || undefined })} />
        <Pick label="Натискання" options={effects} value={look.press ?? ''} onChange={value => give({ press: value as Look['press'] || undefined })} />
      </div>
      {buttonStyle && <>
        <ColorField label="Тло при наведенні" value={look.hoverFill} shown={look.hoverFill ?? buttonStyle.fill} onChange={hoverFill => give({ hoverFill }, 'hoverFill')} />
        <ColorField label="Тло при натисканні" value={look.pressFill} shown={look.pressFill ?? buttonStyle.fill} onChange={pressFill => give({ pressFill }, 'pressFill')} />
      </>}
    </Category>
    <Category title="Стиль і компоненти" badge={node.component ? 'Компонент' : undefined}>
      <div className="group is-actions">
        <button type="button" className="plain" onClick={() => copyStyle(node.id)}><Icon name="copy" size={16} />Копіювати стиль</button>
        {canPaste && <button type="button" className="plain" onClick={pasteStyle}>Застосувати стиль</button>}
      </div>
      <ComponentTools node={node} />
    </Category>
    <Category title="Додатково">
      {name(node)}
      {rest()}
      {box && inside(node)}
    </Category>
  </ColorGroup>;

  function navigation() {
    const ids = header?.nav.children ?? flat?.items ?? [];
    const nav = header?.nav ?? node as BoxNode;
    const enabled = header?.enabled || flat?.enabled;
    const simple = header && simplifyHeader(page, header.section.id);
    return <>
      {simple && <button type="button" className="plain write" onClick={() => {
        change(simple);
        note('Шапка без вкладених груп.', { label: 'Повернути', run: undo });
      }}>Спростити шапку</button>}
      <Check label="Згортати меню на телефоні" value={look.menu ?? !!(header || flat)} onChange={menu => give({ menu })} />
      {!header && <p className="hint">На телефоні в меню ховаються всі кнопки шапки, хоч би де вони стояли.</p>}
      <div className="group">
        <Label text="Пункти меню" />
        <div className="nav-list">
          {ids.map(id => <button type="button" key={id} onClick={() => select(id, 'panel')}>{titleOf(page, id)}<Icon name="open" size={16} /></button>)}
          <button type="button" onClick={() => add(button('Новий пункт', '', { button: 'link' }), { parent: nav.id, index: nav.children.length, zone: header ? undefined : 'end' })}><Icon name="plus" size={18} />Додати пункт</button>
        </div>
      </div>
      {enabled && <More title="Кольори меню" changed={!!look.menuFill || !!look.menuInk}>
        <ColorField label="Тло меню" value={look.menuFill} shown={look.menuFill ?? colorsAt(page, nav, 'phone')['--bg']} onChange={menuFill => give({ menuFill }, 'menuFill')} />
        <ColorField label="Значок меню" value={look.menuInk} shown={menuInk(header?.row ?? nav)} onChange={menuInk => give({ menuInk }, 'menuInk')} />
      </More>}
    </>;
  }

  function content(item: Node): ReactNode {
    switch (item.kind) {
      case 'button': return <>
        <Field label="Напис на кнопці" value={item.label} onChange={label => patch(item.id, { label }, 'label')} />
        <LinkField value={item.link} must onChange={link => patch(item.id, { link }, 'link')} />
        {zoneMenu(page, parent)?.items.includes(item.id) && <button type="button" className="link" onClick={() => select(parent.id, 'panel')}>Налаштувати меню шапки</button>}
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
      case 'box':
      case 'line': return null;
    }
  }

  function style(item: Node): ReactNode {
    switch (item.kind) {
      case 'button': return buttonSettings();
      case 'text': return null;
      case 'image': {
        const icon = !!iconOf(item);
        return <>
          {icon ? <>
            {ink('Колір значка')}
            <Choice label="Тло значка" value={look.plate ? 'plate' : 'none'} options={{ none: 'Без тла', plate: 'Плашка' }} onChange={plate => give({ plate: plate === 'plate' || undefined })} />
            {look.plate && <ColorField label="Колір тла" value={look.fill} shown={look.fill ?? colors['--soft']} onChange={fill => give({ fill }, 'fill')} />}
          </> : look.round !== 'full' && <Choice label="Форма" value={look.ratio ?? 'own'} reset={back('ratio')} options={{ own: 'Своя', square: '1:1', landscape: '4:3', wide: '16:9', portrait: '3:4' }} onChange={ratio => give({ ratio: ratio === 'own' ? undefined : ratio })} />}
        </>;
      }
      case 'line': return <>
        <ColorField label="Колір лінії" value={look.ink} shown={look.ink ?? colors['--line']} onChange={ink => give({ ink }, 'ink')} />
        <Choice label="Товщина" value={look.border === 'thick' ? 'thick' : 'thin'} options={{ thin: 'Тонка', thick: 'Товста' }} onChange={value => give({ border: value === 'thick' ? 'thick' : undefined })} />
      </>;
      case 'box': return <>
        {background(item)}
        {top && <>
          <Check label="Лінія під секцією" value={!!look.divider} onChange={divider => give({ divider: divider || undefined })} />
          {look.divider && edge(colorsAt(page, item, device)['--line'])}
        </>}
      </>;
    }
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
      <Choice label="Насиченість" value={look.weight ?? 'auto'} options={{ auto: 'За стилем', regular: 'Звичайний', bold: 'Жирний' }} onChange={weight => give({ weight: weight === 'auto' ? undefined : weight })} />
      <Choice label="Розмір тексту" value={String(look.textSize ?? usual)} reset={back('textSize')} options={{ 0: 'XS', 1: 'S', 2: 'M', 3: 'L', 4: 'XL', 5: '2XL', 6: '3XL' }}
        onChange={value => give({ textSize: Number(value) === usual && device === 'desktop' ? undefined : Number(value) as Look['textSize'] })} />
      <div className="pair">
        <Pick label="Між рядками" value={look.leading ?? ''} options={{ '': 'Авто', tight: 'Щільно', normal: 'Звично', loose: 'Вільно' }} onChange={v => give({ leading: v as Look['leading'] || undefined })} />
        <Pick label="Між літерами" value={look.tracking ?? ''} options={{ '': 'Авто', tight: 'Щільно', normal: 'Звично', wide: 'Широко' }} onChange={v => give({ tracking: v as Look['tracking'] || undefined })} />
      </div>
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
      <ColorField label="Колір тла" value={look.fill} shown={paint.fill} onChange={fill => give({ fill, opacity: !paint.opacity && fill ? 100 : look.opacity }, 'fill')} />
      <div className="opacity">
        <label>Прозорість тла <span>{100 - paint.opacity}%</span>
          <input type="range" min="0" max="100" value={100 - paint.opacity} aria-label="Прозорість тла" aria-valuetext={100 - paint.opacity + '%'} onChange={event => give({ opacity: 100 - Number(event.target.value) }, 'opacity')} />
        </label>
        <Check label="Без тла" value={!paint.opacity} onChange={none => give({ opacity: none ? 0 : 100 })} />
      </div>
      <Check label="Підкреслення" value={paint.underline} onChange={underline => give({ underline })} />
      {paint.underline && <ColorField label="Колір підкреслення" value={look.underlineColor} shown={look.underlineColor ?? paint.ink} onChange={underlineColor => give({ underlineColor }, 'underlineColor')} />}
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
    return <Choice label={kind === 'image' ? 'Розмір' : 'Ширина'} value={look.fixed ? undefined : now && now in options ? now : natural} reset={back('size')} options={options}
      onChange={value => give({ fixed: undefined, size: value === natural ? undefined : value in smallSizes || value === 'fit' || value === 'full' ? value as Look['size'] : Number(value.slice(1)) as Look['size'] })} />;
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

  function name(item: Node) {
    return <Field label="Назва для себе" value={item.name ?? ''} hint={titleOf(page, item.id)} note="Відвідувачі її не бачать." onChange={value => patch(item.id, { name: value || undefined }, 'name')} />;
  }

  function rest() {
    return <>
      <button type="button" className="link" onClick={() => lock(node!.id)}>Заблокувати елемент</button>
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
      <Choice label="Розташування" value={now} reset={back('layout', 'cols')} options={{ column: <><Bars kind="column" />Стовпчик</>, row: <><Bars kind="row" />Рядок</>, grid: <><Bars kind="grid" />Сітка</>,
        ...(device === 'desktop' || item.look.layout === 'zones' ? { zones: <><Bars kind="zones" />Зони</> } : {}),
        ...(device === 'desktop' || item.look.layout === 'columns' ? { columns: <><Bars kind="columns" />Колонки</> } : {}),
        ...(device === 'desktop' ? { free: <><Bars kind="free" />Вільно</> } : {}) }}
        onChange={(next: Layout) => give({ layout: next, ...(look.valign === 'stretch' || look.valign === 'baseline' ? { valign: undefined } : {}), ...(next === 'columns' && ![2, 3].includes(cols.length) ? { cols: [1, 1] } : {}), ...(next === 'grid' && !(item.look.cols && item.look.cols.length > 1) ? { cols: evenCols(Math.min(3, Math.max(2, item.children.length))) } : {}) })} />
      {now === 'free' && <p className="hint">Перетягніть елемент в одну з дев’яти позицій. На телефоні елементи стануть у стовпчик.</p>}
      {now === 'columns' && (device === 'phone' ? <p className="hint">На телефоні колонки стають одна під одною.</p> : <>
        <Choice label="Кількість колонок" value={String(cols.length)} options={{ 2: 'Дві', 3: 'Три' }} onChange={count => give({ cols: evenCols(Number(count)) })} />
        {cols.length === 2 && <Choice label="Пропорції" value={cols.join(':')} options={{ '1:1': '1:1', '1:2': '1:2', '2:1': '2:1', '3:7': '3:7', '7:3': '7:3', '3:2': '3:2' }} onChange={split => give({ cols: split.split(':').map(Number) })} />}
      </>)}
      {now === 'zones' && <p className="hint">Виберіть елемент і вкажіть його зону або перетягніть у потрібну частину.</p>}
      {now === 'row' && <Choice label="Коли тісно" value={look.keep ? 'keep' : 'wrap'} reset={back('keep')} options={{ wrap: 'Переносити', keep: 'Тримати в ряд' }} onChange={value => give({ keep: value === 'keep' || (device === 'phone' ? false : undefined) })} />}
      {now === 'grid' && <>
        {device === 'desktop' && <Pick label="Стовпчики на планшеті" value={String(look.tabletCols ?? '')} options={{ '': 'Автоматично', 1: 'Один', 2: 'Два', 3: 'Три', 4: 'Чотири' }} onChange={n => give({ tabletCols: n ? Number(n) as Look['tabletCols'] : undefined })} />}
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

function ComponentTools({ node }: { node: Node }) {
  const { page } = useEditor();
  const saved = library().find(item => item.tree.node.component === node.component);
  const [name, rename] = useState(saved?.name ?? titleOf(page, node.id));
  return <>
    <Field label="Назва в бібліотеці" value={name} onChange={rename} />
    <div className="group is-actions">
      <button type="button" className="plain" disabled={!name.trim()} onClick={() => saveComponent(node.id, name.trim())}>
        <Icon name="component" size={16} />{saved ? 'Зберегти як новий' : 'Зберегти в «Мої блоки»'}
      </button>
      {saved && <button type="button" className="plain" disabled={!name.trim()} onClick={() => {
        if (confirm('Замінити вміст усіх незаблокованих пов’язаних копій у цьому браузері? Місцеві зміни копій буде втрачено. На інших сторінках цю дію не можна скасувати.')) saveComponent(node.id, name.trim(), true);
      }}>Оновити всі копії</button>}
      {node.component && <button type="button" className="plain" onClick={() => patch(node.id, { component: undefined })}>Від’єднати копію</button>}
    </div>
  </>;
}
