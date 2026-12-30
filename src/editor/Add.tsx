// Що можна додати: окремі елементи й готові блоки з живим зменшеним виглядом.

import { memo, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { EMPTY_BLOCK, PARTS, READY, type Part } from '../core/blocks.ts';
import type { PhotoBook } from '../core/looks.ts';
import type { SiteLook } from '../core/model.ts';
import { Site } from '../core/Site.tsx';
import type { PanelDrag } from './Canvas.tsx';
import { Icon, type IconName } from './ui.tsx';

const ICONS: Record<string, IconName> = { title: 'title', text: 'text', button: 'button', photo: 'photo', columns: 'pair', card: 'cards', box: 'box', badge: 'badge', line: 'line' };

type OnDrag = (drag: PanelDrag) => void;

/** Мишею з панелі тягнуть. Пальцем панель гортають, тому там досить натиснути. */
function dragOut(event: ReactPointerEvent, part: Part, block: boolean, onDrag: OnDrag) {
  if (event.button !== 0 || event.pointerType === 'touch') return;
  const from = { x: event.clientX, y: event.clientY };
  const move = (next: PointerEvent) => {
    if (Math.hypot(next.clientX - from.x, next.clientY - from.y) < 5) return;
    stop();
    // Після перетягування браузер ще натисне кнопку, з якої почали.
    const swallow = (click: Event) => { click.stopPropagation(); click.preventDefault(); };
    window.addEventListener('click', swallow, { capture: true, once: true });
    window.addEventListener('pointerup', () => setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 0), { once: true });
    onDrag({ part, block, x: next.clientX, y: next.clientY });
  };
  const stop = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', stop);
    window.removeEventListener('pointercancel', stop);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', stop);
  window.addEventListener('pointercancel', stop);
}

export function PartsPanel({ where, onAdd, onDrag }: { where: (part: Part | null) => string; onAdd: (part: Part) => void; onDrag: OnDrag }) {
  return (
    <>
      <p className="hint">{where(null)}</p>
      <div className="parts">
        {PARTS.map((part) => (
          <button key={part.id} type="button" title={where(part)} onPointerDown={(event) => dragOut(event, part, false, onDrag)} onClick={() => onAdd(part)}>
            <Icon name={ICONS[part.id]!} />
            {part.name}
          </button>
        ))}
      </div>
    </>
  );
}

export function BlocksPanel({ site, photos, where, onAdd, onDrag }: { site: SiteLook; photos: PhotoBook; where: string; onAdd: (part: Part) => void; onDrag: OnDrag }) {
  return (
    <>
      <p className="hint">{where}</p>
      <button type="button" className="wide-button" onPointerDown={(event) => dragOut(event, EMPTY_BLOCK, true, onDrag)} onClick={() => onAdd(EMPTY_BLOCK)}><Icon name="plus" /> Порожній блок</button>
      <div className="ready">
        {READY.map((part) => (
          <div key={part.id} className="ready-one" onPointerDown={(event) => dragOut(event, part, true, onDrag)}>
            <Thumb part={part} site={site} photos={photos} />
            <button type="button" onClick={() => onAdd(part)}>{part.name}</button>
          </div>
        ))}
      </div>
    </>
  );
}

/** Трохи ширше за планшет: колонки ще такі, як на комп’ютері, а слова вже видно. */
const PAPER = 980;

/** Той самий показ, що й на сторінці, лише зменшений: видно, як блок виглядатиме в кольорах саме цього сайту. */
const Thumb = memo(function Thumb({ part, site, photos }: { part: Part; site: SiteLook; photos: PhotoBook }) {
  const frame = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const [block] = useState(part.build);
  const [size, setSize] = useState({ scale: 0.15, height: 60 });

  useLayoutEffect(() => {
    const update = () => {
      const scale = frame.current!.clientWidth / PAPER;
      const height = Math.min(210, paper.current!.offsetHeight * scale);
      setSize((old) => (old.scale === scale && old.height === height ? old : { scale, height }));
    };
    update();
    const watch = new ResizeObserver(update);
    watch.observe(frame.current!);
    watch.observe(paper.current!);
    return () => watch.disconnect();
  }, []);

  return (
    <div ref={frame} className="thumb" style={{ height: size.height }} inert>
      <div ref={paper} className="paper" style={{ width: PAPER, transform: `scale(${size.scale})` }}>
        <Site page={{ site, items: [block] }} device="desktop" photos={photos} />
      </div>
    </div>
  );
});
