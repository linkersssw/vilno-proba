import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { pageCss, stuckId } from '../core/css';
import { image, photosOf, ROOT, type ImageNode } from '../core/model';
import baseCss from '../core/page.css?inline';
import { PageView, type EditParts } from '../core/View';
import { isInside, setPhotos } from '../core/ops';
import { addPhoto, photoUrl, usePhotos } from './assets';
import { Bar } from './Bar';
import canvasCss from './canvas.css?inline';
import { PhotoInput } from './controls';
import { markFor, placeAt, startDrag } from './drag';
import { fontCss } from './fonts';
import { Icon } from './Icon';
import { Overlay } from './Overlay';
import { EditLabel, EditText } from './RichText';
import { addSlides } from './Photos';
import { add, change, lockedAt, toggleSelection, compact, get, note, onKey, pickAt, pickDeeper, select, set, useEditor } from './store';

/** Порожнє фото саме пропонує себе заповнити. Повз кнопку його, як і все інше, просто вибирають. */
const NoImage = ({ node }: { node: ImageNode }) => <label className="pick-photo"><Icon name="image" size={24} /><span>Вибрати фото</span><PhotoInput multiple onPick={sources => addSlides(node.id, sources)} /></label>;
const edit: EditParts = { Text: EditText, Label: EditLabel, NoImage, onFrame(id, index) {
  set({ slide: { id, index } });
} };
const BLANK = '<!DOCTYPE html><html lang="uk"><head><meta charset="utf-8"></head><body></body></html>';
/** Вужче комп’ютерну сторінку не показуємо, а зменшуємо цілою: інакше вона вдавала б планшет. */
const DESKTOP = 1200;

/** Жива сторінка в рамці. Усе редакторське малює Overlay поверх, тому сама сторінка така, як у відвідувача. */
export function Canvas() {
  const { page, slide, device, sample, reveal, selected, target, menu, tablet, note: message } = useEditor();
  const inspected = selected ? page.nodes[selected] : undefined;
  usePhotos();
  const [doc, setDoc] = useState<Document | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState({ width: 1000, height: 700 });

  useLayoutEffect(() => {
    const watch = new ResizeObserver(([entry]) => setRoom({ width: Math.max(1, entry!.contentRect.width), height: Math.max(1, entry!.contentRect.height) }));
    watch.observe(stage.current!);
    return () => watch.disconnect();
  }, []);
  const width = device === 'phone' ? Math.min(390, room.width) : tablet ? 820 : Math.max(room.width, DESKTOP);
  const scale = Math.min(1, room.width / width);
  const height = device === 'phone' ? Math.min(844, room.height) : room.height / scale;

  useEffect(() => {
    if (!doc) return;
    const drop = async (event: DragEvent) => {
      event.preventDefault();
      const file = [...event.dataTransfer?.files ?? []].find(item => item.type.startsWith('image/'));
      if (!file) return;
      const place = placeAt(get().page, doc, event.clientX, event.clientY, { tree: image(), section: false }) ?? { parent: ROOT, index: 0 };
      try { add(image(await addPhoto(file)), place); } catch { note('Не вдалося прочитати це фото. Спробуйте інше.'); }
    };
    const over = (event: DragEvent) => event.preventDefault();
    doc.addEventListener('keydown', onKey);
    doc.addEventListener('drop', drop);
    doc.addEventListener('dragover', over);
    return () => { doc.removeEventListener('keydown', onKey); doc.removeEventListener('drop', drop); doc.removeEventListener('dragover', over); };
  }, [doc]);

  useEffect(() => { doc?.defaultView?.scrollTo({ top: 0, behavior: 'instant' }); }, [doc, sample]);

  // Після дублювання або вибору групи старий текст більше не має приймати введення.
  useLayoutEffect(() => {
    const active = doc?.activeElement as HTMLElement | null;
    if (active?.isContentEditable && active.closest('[data-id]')?.id !== selected) active.blur();
  }, [doc, selected]);

  // Додали, пересунули або вибрали в панелі — показуємо це цілим, а не самим краєчком.
  useEffect(() => {
    const view = doc?.defaultView;
    if (!view || !doc || menu) return;
    if (target) {
      // Панель зменшує полотно. Місце вставки має лишитися видимим, навіть коли вибрано щось угорі.
      const line = markFor(get().page, doc, target);
      if (line) view.scrollBy({ top: line.top - view.innerHeight / 2, behavior: 'instant' });
      return;
    }
    const id = reveal?.id ?? selected;
    const rect = id && doc.getElementById(id)?.getBoundingClientRect();
    if (!rect) return;
    if (!rect.width && !rect.height) return;
    // Резервуємо місце для ручки й «+», лише якщо весь елемент поміщається.
    // Закріплена шапка лежить поверх сторінки, тож вільне місце починається під нею.
    const { page, device } = get();
    const head = stuckId(page, device);
    // Розгорнуте меню в закріпленій шапці може прокручуватися окремо від сторінки.
    if (head && head === id) doc.getElementById(head)?.scrollTo(0, 0);
    if (head && id !== head && isInside(page, id, head)) {
      const header = doc.getElementById(head);
      if (header && header.scrollHeight > header.clientHeight) {
        const bounds = header.getBoundingClientRect();
        header.scrollTop += Math.max(0, rect.bottom - bounds.bottom + 4) - Math.max(0, bounds.top - rect.top + 4);
        return;
      }
    }
    const roof = head && id !== head && !isInside(page, id, head) ? doc.getElementById(head)?.getBoundingClientRect() : undefined;
    const cover = roof && roof.top <= 1 ? Math.max(0, roof.bottom) : 0;
    const free = view.innerHeight - cover;
    const space = Math.max(0, free - rect.height);
    const above = cover + Math.min(40, space / 2);
    const below = Math.min(72, space - above + cover);
    const tall = rect.height > free;
    if (!reveal && rect.bottom > cover && rect.top < view.innerHeight && (tall || rect.bottom <= view.innerHeight)) return;
    const by = tall ? rect.top - cover : rect.top < above ? rect.top - above : Math.max(0, rect.bottom + below - view.innerHeight);
    if (Math.abs(by) > 1) view.scrollBy({ top: by, behavior: 'instant' });
  }, [doc, reveal, selected, width, height, target, menu, inspected?.phone, inspected?.look]);

  const css = useMemo(() => pageCss(page), [page]);

  const idAt = (target: EventTarget) => (target as Element).closest?.<HTMLElement>('[data-id]')?.dataset.id ?? null;
  function click(event: MouseEvent) {
    const toggle = (event.target as Element).closest<HTMLElement>('.menu-toggle');
    if (toggle) {
      select(toggle.dataset.section!, 'canvas');
      if (compact.matches) set({ panelOpen: false });
      return;
    }
    if ((event.target as Element).closest('.carousel button')) return;
    if ((event.target as Element).closest('a')) event.preventDefault();
    const id = pickAt(idAt(event.target));
    if (id && event.shiftKey) { event.preventDefault(); toggleSelection(id); return; }
    select(id, (doc?.activeElement as HTMLElement)?.isContentEditable ? 'typing' : 'canvas');
  }
  function deeper(event: MouseEvent) {
    const id = idAt(event.target);
    if (!id || lockedAt(id)) return;
    const node = get().page.nodes[id];
    if (node?.kind === 'box') pickDeeper(id);
    if (node?.kind === 'image' && node.src && !(event.target as Element).closest('button')) {
      const file = document.createElement('input');
      file.type = 'file';
      file.accept = 'image/*';
      const index = get().slide?.id === id ? get().slide!.index : 0;
      file.onchange = async () => {
        if (!file.files?.[0]) return;
        try {
          const src = await addPhoto(file.files[0]);
          const { page } = get();
          const item = page.nodes[id];
          if (item?.kind !== 'image') return;
          const photos = photosOf(item);
          photos[index] = { src, alt: '', focus: [50, 50] };
          change(setPhotos(page, id, photos));
        } catch { note('Не вдалося замінити фото.'); }
      };
      file.click();
    }
  }
  /** Клацнули не в текст. Браузер поставив би курсор у найближчий, і Delete стирав би літери, а не вибране. */
  function leaveText(event: MouseEvent) {
    if (event.shiftKey && get().selected !== idAt(event.target)) {
      event.preventDefault();
      (doc?.activeElement as HTMLElement | null)?.blur();
      return;
    }
    if ((event.target as Element).closest('[contenteditable]')) {
      // Перший дотик відкриває налаштування, наступний ставить курсор у текст.
      if (compact.matches && idAt(event.target) !== get().selected) {
        event.preventDefault();
        (doc?.activeElement as HTMLElement | null)?.blur();
      }
      return;
    }
    event.preventDefault();
    (document.activeElement as HTMLElement | null)?.blur();
    doc!.defaultView!.focus();
    (doc!.activeElement as HTMLElement | null)?.blur();
    doc!.getSelection()?.removeAllRanges();
  }
  function press(event: PointerEvent) {
    if ((event.target as Element).closest('.carousel, .menu-toggle')) return;
    const id = pickAt(idAt(event.target));
    const node = id ? get().page.nodes[id] : undefined;
    if (!node || event.shiftKey || lockedAt(node.id) || event.pointerType !== 'mouse' || (event.target as Element).closest('[contenteditable]')) return;
    // Тло групи тягнеться, лише коли групу вже вибрано: інакше секції їздили б від випадкового руху.
    if (node.kind === 'box' && get().selected !== id) return;
    startDrag(event.nativeEvent, { move: node.id });
  }

  return (
    <main className="work">
      <Bar />
      <div className="stage" ref={stage} onClick={event => { if (event.target === event.currentTarget) select(null); }}>
        <div className="page-frame" data-device={tablet ? 'tablet' : device} style={{ width: width * scale, height: height * scale }}>
          <iframe title="Ваша сторінка" srcDoc={BLANK} style={{ width, height, scale: String(scale) }} onLoad={event => setDoc(event.currentTarget.contentDocument)} />
          {doc && createPortal(<><style>{fontCss + baseCss + canvasCss}</style><style>{css}</style></>, doc.head)}
          {doc && createPortal(
            <>
              <div onClick={click} onDoubleClick={deeper} onMouseDown={leaveText} onPointerDown={press} onPointerLeave={() => get().hover && set({ hover: null })}
                onFocus={event => { if ((event.target as HTMLElement).isContentEditable) select(idAt(event.target), 'typing'); }}
                onPointerOver={event => { if (event.pointerType === 'touch') return; const id = pickAt(idAt(event.target)); if (id !== get().hover) set({ hover: id }); }}>
                <PageView page={page} photo={photoUrl} edit={{ ...edit, slide, selected }} />
              </div>
              <Overlay doc={doc} scale={scale} />
            </>, doc.body)}
        </div>
        {message && <p className="note" role="status">{message.text}{message.action && <button type="button" onClick={message.action.run}>{message.action.label}</button>}</p>}
      </div>
    </main>
  );
}
