import type { ComponentType, ReactNode } from 'react';
import { href, lookOn, plain, ROOT, type ButtonNode, type ImageNode, type Node, type Page, type Run, type TextNode } from './model';
import { linesOf } from './richText';

/** Чим редактор підміняє показ. Без цього виходить сторінка, яку бачить відвідувач. */
export interface EditParts {
  Text: ComponentType<{ node: TextNode }>;
  Label: ComponentType<{ node: ButtonNode }>;
  NoImage: ComponentType<{ node: ImageNode }>;
}
interface Props { page: Page; photo: (src: string) => string | undefined; edit?: EditParts }

export function PageView(props: Props) {
  const root = props.page.nodes[ROOT];
  return <div className="site">{root?.kind === 'box' && root.children.map(id => <NodeView key={id} {...props} id={id} top />)}</div>;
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
  const mark = { id, 'data-id': edit ? id : undefined };

  switch (node.kind) {
    case 'box': {
      const Tag = top ? 'section' : 'div';
      const back = node.photo && photo(node.photo);
      return (
        <Tag {...mark} className="box" data-tone={node.look.fill ? undefined : node.look.tone} data-fill={node.look.fill ? '' : undefined} data-photo={back ? '' : undefined} data-empty={edit && !node.children.length ? '' : undefined}>
          {back && <><img className="back" src={back} alt="" draggable={false} /><span className="shade" /></>}
          {node.children.map(child => <NodeView key={child} {...props} id={child} />)}
        </Tag>
      );
    }
    case 'text': {
      const { Tag, Line } = textTags(node);
      if (edit) return <edit.Text key={Tag} node={node} />;
      return <Tag {...mark} className="text" data-role={node.role}>{linesOf(node.runs).map((runs, i) => <Line className="line" key={i}>{runs.map((run, j) => <RunView key={j} run={run} page={page} />)}</Line>)}</Tag>;
    }
    case 'image': return <ImageView node={node} mark={mark} {...props} />;
    case 'button': {
      const style = { ...mark, className: 'button', 'data-button': node.look.button };
      if (edit) return <span {...style}><edit.Label node={node} /></span>;
      return <a {...style} href={href(page, node.link)}>{node.label}</a>;
    }
    case 'line': return <hr {...mark} className="rule" />;
  }
}

export function textTags(node: TextNode) {
  if (node.list) return { Tag: node.list === 'bullet' ? 'ul' : 'ol', Line: 'li' } as const;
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
  const src = node.src && photo(node.src);
  if (!src) return edit ? <div {...mark} className="image no-image" data-ratio={lookOn(node, 'desktop').ratio}><edit.NoImage node={node} /></div> : null;
  const style = { objectPosition: `${node.focus[0]}% ${node.focus[1]}%` };
  const link = !edit && href(page, node.link);
  if (link) return <a {...mark} className="image" href={link} style={style}><img src={src} alt={node.alt} style={style} /></a>;
  return <img {...mark} className="image" src={src} alt={node.alt} style={style} draggable={false} />;
}
