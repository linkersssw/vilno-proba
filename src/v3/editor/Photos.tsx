import { useRef, type PointerEvent } from 'react';
import { photosOf, type ImageNode, type Slide } from '../core/model';
import { setPhotos } from '../core/ops';
import { photoUrl, usePhotos } from './assets';
import { Check, Choice, Field, Label, PhotoInput } from './controls';
import { Icon } from './Icon';
import { change, get, patch, set, useEditor } from './store';

export function addSlides(id: string, sources: string[]) {
  const { page } = get();
  const item = page.nodes[id];
  if (item?.kind !== 'image') return;
  const photos = item.src ? photosOf(item) : [];
  const added = sources.map((src): Slide => ({ src, alt: '', focus: [50, 50] }));
  change(setPhotos(page, id, [...photos, ...added]));
  set({ slide: { id, index: photos.length } });
}

export function Photos({ item, crop }: { item: ImageNode; crop: boolean }) {
  usePhotos();
  const { page, slide } = useEditor();
  const { id } = item;
  const photos = photosOf(item);
  const many = photos.length > 1;
  const index = slide?.id === id && photos[slide.index] ? slide.index : 0;
  const current = photos[index]!;
  const src = current.src && photoUrl(current.src);
  const choose = (index: number) => set({ slide: { id, index } });
  function edit(value: Partial<Slide>, tag?: string) {
    const page = get().page;
    const node = page.nodes[id];
    if (node?.kind !== 'image') return;
    const list = photosOf(node);
    const at = list.findIndex(p => p.src === current.src);
    if (at < 0) return;
    list[at] = { ...list[at]!, ...value };
    change(setPhotos(page, id, list), { tag: tag && id + current.src + tag });
  }
  function move(from: number, to: number) {
    if (from === to) return;
    const next = photos.slice();
    next.splice(to, 0, ...next.splice(from, 1));
    change(setPhotos(page, id, next));
    choose(to);
  }

  const drag = useRef<number | null>(null);
  function target(event: PointerEvent) {
    const el = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-thumb]');
    return el && event.currentTarget.parentElement?.contains(el) ? el : null;
  }
  function clear(event: PointerEvent) {
    event.currentTarget.parentElement?.querySelector('.destination')?.classList.remove('destination');
  }
  return <>
    <label className="plain is-file"><Icon name={item.src ? 'plus' : 'image'} />{item.src ? 'Додати ще фото' : 'Вибрати фото'}
      <PhotoInput multiple onPick={sources => addSlides(id, sources)} />
    </label>
    {many && <div className="group">
      <Label text={`Фото ${index + 1} з ${photos.length}`} />
      <p className="hint">Щоб змінити порядок, перетягніть фото.</p>
      <div className="thumbs">{photos.map((p, i) =>
        <button key={p.src} type="button" data-thumb={i} aria-label={`Фото ${i + 1}`} aria-pressed={i === index}
          onClick={e => { if (!e.detail) choose(i); }}
          onPointerDown={e => {
            if (!e.isPrimary || e.button) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = i;
          }}
          onPointerMove={e => {
            if (drag.current === null) return;
            clear(e);
            target(e)?.classList.add('destination');
          }}
          onPointerCancel={e => { clear(e); drag.current = null; }}
          onPointerUp={e => {
            if (drag.current === null) return;
            clear(e);
            const to = target(e);
            drag.current = null;
            if (to) Number(to.dataset.thumb) === i ? choose(i) : move(i, Number(to.dataset.thumb));
          }}>
          <img src={photoUrl(p.src)} draggable={false} alt="" />
        </button>)}</div>
      <div className="photo-tools">
        <button className="plain" aria-label="Пересунути ліворуч" disabled={!index} onClick={() => move(index, index - 1)}><Icon name="left" /></button>
        <button className="plain" aria-label="Пересунути праворуч" disabled={index === photos.length - 1} onClick={() => move(index, index + 1)}><Icon name="right" /></button>
        <button className="plain" aria-label="Видалити фото" onClick={() => {
          change(setPhotos(page, id, photos.filter((_, i) => i !== index)));
          choose(Math.min(index, photos.length - 2));
        }}><Icon name="trash" /></button>
      </div>
    </div>}
    {item.src && <label className="plain is-file"><Icon name="image" size={18} />Замінити фото
      <PhotoInput onPick={src => edit({ src, focus: [50, 50] })} />
    </label>}
    {many && <>
      <Choice label="Анімація" value={item.effect ?? 'fade'} options={{ fade: 'Згасання', slide: 'Гортання', zoom: 'Наближення' }} onChange={effect => patch(id, { effect })} />
      <Choice label="Автозміна" value={String(item.seconds ?? 0)} options={{ 0: 'Вимк.', 3: '3 с', 5: '5 с', 7: '7 с' }} onChange={v => patch(id, { seconds: Number(v) })} />
      <Choice label="Індикатор" value={item.indicator ?? 'dots'} options={{ dots: 'Крапки', count: 'Лічильник', none: 'Без' }} onChange={indicator => patch(id, { indicator })} />
      <Check label="Показувати стрілки" value={item.arrows !== false} onChange={arrows => patch(id, { arrows })} />
      {!!item.seconds && <p className="hint">Автозміна запускається в перегляді. У редакторі натисніть ▶ на фото.</p>}
    </>}
    {src && (crop || many) && <div className="group">
      <Label text="Найважливіше місце" />
      <button type="button" className={many ? 'focus slide-focus' : 'focus'} aria-label="Натисніть на найважливіше місце фото" onClick={event => {
        const rect = event.currentTarget.getBoundingClientRect();
        if (event.detail) edit({ focus: [Math.round((event.clientX - rect.left) / rect.width * 100), Math.round((event.clientY - rect.top) / rect.height * 100)] });
      }}><img src={src} alt="" draggable={false} /><i style={{ left: `${current.focus[0]}%`, top: `${current.focus[1]}%` }} /></button>
    </div>}
    <Field label="Що на фото" value={current.alt} hint="Для тих, хто слухає сторінку" onChange={alt => edit({ alt }, 'alt')} />

  </>;
}
