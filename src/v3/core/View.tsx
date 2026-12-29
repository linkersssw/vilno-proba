import { useEffect, useRef, type ComponentType, type ReactNode } from 'react';
import { mobileMenu } from './menu.js';
import { menuFor } from './appearance';
import { isInside } from './ops';
import { slider } from './slider.js';
import { hasZones, inButtonRow, lanesOf, zoneOf, zoneMenu, type BoxNode, iconOf, photosOf, href, lookOn, plain, ROOT, type ButtonNode, type ImageNode, type Node, type Page, type Run, type TextNode } from './model';
import { linesOf } from './richText';

/** Чим редактор підміняє показ. Без цього виходить сторінка, яку бачить відвідувач. */
export interface EditParts {
  selected?: string | null;
  locked?: boolean;
  Text: ComponentType<{ node: TextNode }>;
  Label: ComponentType<{ node: ButtonNode }>;
  slide?: { id: string; index: number };
  onFrame: (id: string, index: number) => void;
  NoImage: ComponentType<{ node: ImageNode }>;
}
interface Props { page: Page; photo: (src: string) => string | undefined; edit?: EditParts }

export function PageView(props: Props) {
  const root = props.page.nodes[ROOT];
  const back = root?.kind === 'box' && root.photo && props.photo(root.photo);
  const backgroundImage = back ? `linear-gradient(color-mix(in srgb, var(--bg) 85%, transparent) 0 100%), url("${back}")` : undefined;
  return <div className="site" style={{ backgroundImage }}>{root?.kind === 'box' && root.children.map(id => <NodeView key={id} {...props} id={id} top />)}</div>;
}

/** Порожнє відвідувач не бачить. Група з тлом чи висотою не порожня: її могли поставити навмисно. */
function isEmpty(page: Page, node: Node): boolean {
  switch (node.kind) {
    case 'text': return !plain(node.runs).trim();
    case 'button': return !node.label.trim();
    case 'image': return !node.src;
    case 'line': return false;
    case 'box': return !node.look.tone && !node.look.fill && !node.photo && !node.look.height && node.children.every(id => !page.nodes[id] || isEmpty(page, page.nodes[id]));
  }
}

function NodeView({ id, top, ...props }: Props & { id: string; top?: boolean }): ReactNode {
  const { page, photo, edit } = props;
  const node = page.nodes[id];
  if (!node || (!edit && isEmpty(page, node))) return null;
  const locked = edit?.locked || node.locked;
  const mark = { id, 'data-id': edit ? id : undefined };

  switch (node.kind) {
    case 'box': {
      const Tag = top ? 'section' : 'div';
      const menu = !top && menuFor(page, node);
      const showMenu = menu && (edit || node.children.some(child => {
        const item = page.nodes[child]!;
        return !isEmpty(page, item) && !lookOn(item, 'phone').hidden;
      }));
      const back = node.photo && photo(node.photo);
      return <>
        {menu && showMenu && <MenuButton id={id} section={menu.section.id} edit={edit} inside={!!edit?.selected && isInside(page, edit.selected, id)} />}
        <Tag {...mark} className="box" data-tone={node.look.fill ? undefined : node.look.tone} data-fill={node.look.fill ? '' : undefined} data-photo={back ? '' : undefined} data-empty={edit && !node.children.length ? '' : undefined}>
          {back && <><img className="back" src={back} alt="" draggable={false} /><span className="shade" /></>}
          <Contents {...props} edit={edit && locked ? { ...edit, locked } : edit} box={node} />
        </Tag>
      </>;
    }
    case 'text': {
      const { Tag, Line } = textTags(node);
      if (edit && !locked) return <edit.Text key={Tag} node={node} />;
      return <Tag {...mark} className="text" data-role={node.role} data-list={node.list}>{linesOf(node.runs).map((runs, i) => <Line className="line" key={i}>{runs.map((run, j) => <RunView key={j} run={run} page={page} />)}</Line>)}</Tag>;
    }
    case 'image': return <ImageView node={node} mark={mark} {...props} edit={edit && locked ? { ...edit, locked } : edit} />;
    case 'button': {
      const style = { ...mark, className: 'button', 'data-button': node.look.button };
      if (edit && locked) return <span {...style}>{node.label}</span>;
      if (edit) return <span {...style}><edit.Label node={node} /></span>;
      return <a {...style} href={href(page, node.link)}>{node.label}</a>;
    }
    case 'line': return <hr {...mark} className="rule" />;
  }
}

function Contents({ box, ...props }: Props & { box: BoxNode }) {
  const { page, edit } = props;
  const children = box.children.filter(id => edit || !isEmpty(page, page.nodes[id]!));
  const view = (id: string) => <NodeView key={id} {...props} id={id} />;
  function items(ids: string[]) {
    const out: ReactNode[] = [];
    for (let i = 0; i < ids.length;) {
      const id = ids[i]!;
      if (!inButtonRow(box, page.nodes[id]!)) { out.push(view(id)); i++; continue; }
      const start = i;
      while (i < ids.length && inButtonRow(box, page.nodes[ids[i]!]!)) i++;
      out.push(<div key={id} className="button-row">{ids.slice(start, i).map(view)}</div>);
    }
    return out;
  }
  if (!hasZones(box.look)) return items(children);
  const menu = zoneMenu(page, box);
  return lanesOf(box.look).map(zone => {
    const ids = children.filter(id => zoneOf(box, page.nodes[id]!) === zone);
    const toggle = zone === 'end' && menu?.enabled && ids.some(id => !lookOn(page.nodes[id]!, 'phone').hidden);
    const id = box.id + '-' + zone;
    const inside = !!edit?.selected && ids.some(child => isInside(page, edit.selected!, child));
    return <Lane key={zone} id={id} zone={zone} edit={edit} section={box.id} toggle={!!toggle} inside={inside}>{items(ids)}</Lane>;
  });
}

function Lane({ id, zone, edit, section, toggle, inside, children }: {
  id: string; zone: string; edit?: EditParts; section: string; toggle: boolean; inside: boolean; children: ReactNode;
}) {
  return <>
    {toggle && <MenuButton id={id} section={section} edit={edit} inside={inside} />}
    <div id={id} data-zone={zone} className="lane box">{children}</div>
  </>;
}

function MenuButton({ id, section, edit, inside }: { id: string; section: string; edit?: EditParts; inside: boolean }) {
  const ref = useRef<HTMLButtonElement>(null);
  const editing = !!edit;
  const control = useRef<ReturnType<typeof mobileMenu>>(undefined);
  useEffect(() => {
    if (!editing) return;
    const menu = mobileMenu(ref.current!, true);
    control.current = menu;
    return () => menu.destroy();
  }, [editing]);
  // Вибір посилання через «Будову» теж має відкрити меню.
  useEffect(() => { if (inside) control.current?.show(true); }, [inside, edit?.selected]);
  return <button type="button" ref={ref} className="menu-toggle" aria-label="Відкрити меню" aria-expanded="false" aria-controls={id} data-section={editing ? section : undefined}>
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path className="bars" d="M3 5h18M3 12h18M3 19h18" /><path className="cross" d="m5 5 14 14M5 19 19 5" />
    </svg>
  </button>;
}

export function textTags(node: TextNode) {
  if (node.list) return { Tag: node.list === 'number' ? 'ol' : 'ul', Line: 'li' } as const;
  if (node.role === 'title') return { Tag: 'h1', Line: 'span' } as const;
  if (node.role === 'heading') return { Tag: 'h2', Line: 'span' } as const;
  if (node.role === 'subheading') return { Tag: 'h3', Line: 'span' } as const;
  return { Tag: 'div', Line: 'p' } as const;
}

function RunView({ run, page }: { run: Run; page: Page }) {
  let out: ReactNode = run.text;
  if (run.italic) out = <i>{out}</i>;
  if (run.bold) out = <b>{out}</b>;
  const link = run.link && href(page, run.link);
  return link ? <a href={link}>{out}</a> : out;
}

function ImageView({ node, mark, page, photo, edit }: Props & { node: ImageNode; mark: object }) {
  const icon = iconOf(node);
  if (icon) {
    const link = !edit && href(page, node.link);
    const Tag = link ? 'a' : 'span';
    // Без опису значок — лише прикраса, і вголос його не читають. Посиланню назва потрібна завжди.
    const label = node.alt.trim() || (link ? icon.name : '');
    return <Tag {...mark} className="image icon" data-plate={node.look.plate ? '' : undefined} href={link || undefined} role={label && !link ? 'img' : undefined} aria-label={label || undefined} aria-hidden={label ? undefined : true}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icon.path} /></svg>
    </Tag>;
  }
  if (node.slides?.length) {
    const slides = photosOf(node).map(p => ({ ...p, src: photo(p.src) })).filter(p => p.src);
    if (slides.length > 1) return <Carousel node={node} mark={mark} page={page} edit={edit} slides={slides} />;
  }
  const src = node.src && photo(node.src);
  if (!src) return edit ? <div {...mark} className="image no-image" data-ratio={lookOn(node, 'desktop').ratio} data-small={typeof node.look.size === 'string' ? '' : undefined}>{!edit.locked && <edit.NoImage node={node} />}</div> : null;
  const style = { objectPosition: `${node.focus[0]}% ${node.focus[1]}%` };
  const link = !edit && href(page, node.link);
  if (link) return <a {...mark} className="image" href={link} style={style}><img src={src} alt={node.alt} style={style} /></a>;
  return <img {...mark} className="image" src={src} alt={node.alt} style={style} draggable={false} />;
}

function Carousel({ node, mark, page, edit, slides }: Pick<Props, 'page' | 'edit'> & {
  node: ImageNode; mark: object; slides: { src?: string; alt: string; focus: number[] }[];
}) {
  const root = useRef<HTMLDivElement>(null);
  const control = useRef<ReturnType<typeof slider>>(undefined);
  const count = slides.length;
  const index = edit?.slide?.id === node.id ? Math.min(edit.slide.index, count - 1) : 0;
  const onFrame = edit?.onFrame;
  useEffect(() => {
    if (!onFrame) return;
    const instance = slider(root.current!, index, i => onFrame(node.id, i));
    control.current = instance;
    return () => instance.destroy();
  }, [node.id, onFrame, count, node.indicator, node.seconds]);
  useEffect(() => { control.current?.show(index); }, [index]);
  const link = !edit && href(page, node.link);
  const frames = slides.map(({ src, alt, focus }, i) => (
    <img key={i} className="frame" src={src} alt={alt} draggable={false} aria-hidden={i !== 0}
      style={{ objectPosition: `${focus[0]}% ${focus[1]}%` }} />
  ));
  return <div {...mark} ref={root} className="image carousel" role="group" aria-label="Слайдер фото" tabIndex={0}
    data-effect={node.effect} data-seconds={node.seconds ?? 0}>
    {link ? <a className="frames" href={link} draggable={false}>{frames}</a> : <div className="frames">{frames}</div>}
    {node.arrows !== false && <>
      <button type="button" aria-label="Попереднє фото" data-step="-1" />
      <button type="button" aria-label="Наступне фото" data-step="1" />
    </>}
    {node.indicator !== 'none' && (node.indicator === 'count'
      ? <span className="counter">1 / {count}</span>
      : <span className="dots" aria-hidden="true">{slides.map((_, i) => <i key={i} className={i ? '' : 'active'} />)}</span>)}
    {!!node.seconds && <button type="button" className="play" aria-label="Пауза" />}
  </div>;
}
