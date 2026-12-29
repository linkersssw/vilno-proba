import { useEffect, useRef, useState, type ReactNode } from 'react';
import { iconOf, kindName, ROOT } from '../core/model';
import { isTop, parentOf } from '../core/ops';
import { samples } from '../core/samples';
import { AddPanel } from './AddPanel';
import { Canvas } from './Canvas';
import './editor.css';
import { Flower, Icon, type IconName } from './Icon';
import { LookPanel } from './LookPanel';
import { NodePanel } from './NodePanel';
import { download, preview } from './publish';
import { closePanel, compact, get, note, onKey, openSample, redo, select, set, showPanel, undo, useEditor, type Panel } from './store';
import { TreePanel } from './TreePanel';

const panels: Record<Panel, { name: string; icon: IconName; show: (selected: string | null) => ReactNode }> = {
  add: { name: 'Додати', icon: 'plus', show: () => <AddPanel /> },
  tree: { name: 'Будова', icon: 'tree', show: () => <TreePanel /> },
  node: { name: 'Елемент', icon: 'tune', show: selected => <NodePanel key={selected} /> },
  look: { name: 'Сторінка', icon: 'look', show: () => <LookPanel /> },
};
const failed = () => note('Не вдалося зібрати сторінку. Спробуйте ще раз.');

export function App() {
  const state = useEditor();
  const { page, panel, panelOpen, device, sample, saved, past, future, selected, target } = state;
  const [mobile, setMobile] = useState(compact.matches);
  const { inspector, tablet, extra } = state;
  const node = selected ? page.nodes[selected] : undefined;
  const properties = useRef<HTMLDivElement>(null);
  const kind = panel === 'node' && selected ? page.nodes[selected]?.kind : undefined;
  /** Натиснули «Додати секцію» на сторінці — одразу показуємо готові секції, а не початок панелі. */
  const wantsSection = panel === 'add' && !!target && ('parent' in target ? target.parent === ROOT : isTop(page, target.beside));
  const box = useRef<HTMLDivElement>(null);
  const editor = useRef<HTMLDivElement>(null);
  const [large, setLarge] = useState(false);
  const start = useRef(0);
  const parent = selected && kind ? parentOf(page, selected) : null;
  const title = kind && selected ? kindName(page, selected)
    : wantsSection ? 'Додати секцію'
    : panel === 'look' ? 'Вигляд сторінки' : panels[panel].name;

  useEffect(() => {
    function resize() {
      const { selected } = get();
      setMobile(compact.matches);
      set({ panel: !compact.matches && get().panel === 'node' ? 'tree' : get().panel, tablet: false, device: compact.matches ? 'phone' : 'desktop', panelOpen: !compact.matches, target: null, menu: false, reveal: selected ? { id: selected } : null });
    }
    compact.addEventListener('change', resize);
    return () => compact.removeEventListener('change', resize);
  }, []);

  // Клавіатура телефона може затулити нижню панель, навіть коли висота вікна не змінилася.
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const fit = () => {
      const el = editor.current!;
      const visible = compact.matches && viewport.scale === 1 && viewport.height < innerHeight - 60;
      el.style.height = visible ? viewport.height + 'px' : '';
      el.style.top = visible ? viewport.offsetTop + 'px' : '';
      if (visible && box.current?.contains(document.activeElement)) document.activeElement?.scrollIntoView({ block: 'nearest' });
    };
    viewport.addEventListener('resize', fit);
    viewport.addEventListener('scroll', fit);
    return () => { viewport.removeEventListener('resize', fit); viewport.removeEventListener('scroll', fit); };
  }, []);

  useEffect(() => {
    // Файл, який упустили повз сторінку, браузер відкрив би замість редактора.
    const stop = (event: DragEvent) => event.preventDefault();
    addEventListener('keydown', onKey);
    addEventListener('dragover', stop);
    addEventListener('drop', stop);
    return () => { removeEventListener('keydown', onKey); removeEventListener('dragover', stop); removeEventListener('drop', stop); };
  }, []);
  // Після вибору показуємо заголовок і перші поля нового елемента.
  useEffect(() => {
    if (panel !== 'tree') box.current?.scrollTo(0, 0);
    if (!panelOpen) setLarge(false);
  }, [panel, kind, panelOpen, mobile && selected]);
  useEffect(() => { properties.current?.scrollTo(0, 0); }, [selected, !!extra.length]);
  // Додали секцію — теж: можна одразу взяти наступну.
  useEffect(() => {
    const ready = wantsSection && box.current?.querySelector<HTMLElement>('#ready');
    if (ready) box.current!.scrollTo(0, ready.offsetTop - (compact.matches ? 58 : 14));
  }, [wantsSection, target]);

  // Інший екран — інша висота всього. Без цього вибране втекло б з очей.
  const show = (next: typeof device, tablet = false) => set({ device: next, tablet, reveal: selected ? { id: selected } : null });
  const tool = (icon: IconName, label: string, run: () => void, off = false) => (
    <button type="button" aria-label={label} title={label} disabled={off} onClick={run}><Icon name={icon} /></button>
  );
  const switchTo = device === 'desktop' ? 'phone' : 'desktop';
  const deviceLabel = device === 'desktop' ? 'Показати на телефоні' : 'Показати на комп’ютері';
  const status = saved ? 'Збережено' : 'Зберігаємо…';

  return (
    <div className="editor" ref={editor} data-closed={!panelOpen || undefined} data-folded={!inspector || undefined} data-large={panelOpen && large || undefined}>
      <header className="top">
        <div className="project">
          <h1><Flower /><span>Vilno</span></h1>
          <label className="sample">
            <span title={page.title}>{page.title || samples[sample]!.name}</span><Icon name="open" size={16} />
            <select aria-label="Приклад сторінки" value={sample} onChange={event => openSample(event.target.value)}>
              {Object.entries(samples).map(([key, item]) => <option key={key} value={key}>{item.name}</option>)}
            </select>
          </label>
          <p className="state" role="status" aria-label={status} title={status} data-saved={saved}><span>{status}</span></p>
        </div>
        <div className="tools is-switch" role="group" aria-label="Як показати сторінку">
          <button type="button" aria-pressed={device === 'desktop' && !tablet} onClick={() => show('desktop')}><Icon name="desktop" />Комп’ютер</button>
          <button type="button" aria-pressed={tablet} onClick={() => show('desktop', true)}><Icon name="tablet" />Планшет</button>
          <button type="button" aria-pressed={device === 'phone'} onClick={() => show('phone')}><Icon name="phone" />Телефон</button>
        </div>
        <div className="tools end">
          {tool('undo', 'Скасувати, Ctrl+Z', undo, !past.length)}
          {tool('redo', 'Повторити, Ctrl+Y', redo, !future.length)}
          <button className="device" type="button" title={deviceLabel} aria-label={deviceLabel} onClick={() => show(switchTo)}><Icon name={device} /></button>
          {tool('save', 'Завантажити сторінку файлом', () => void download(get().page).catch(failed))}
          <button type="button" className="main" aria-label="Переглянути" title="Переглянути" onClick={() => void preview(get().page).catch(failed)}><Icon name="eye" /><span>Переглянути</span></button>
        </div>
      </header>
      <nav className="rail" aria-label="Панелі">
        {(Object.keys(panels) as Panel[]).map(key => {
          if (!mobile && key === 'node') return null;
          const active = panelOpen && key === panel;
          return <button type="button" key={key} data-panel={key} aria-controls="inspector" aria-expanded={active}
            onClick={() => active ? closePanel() : showPanel(key)}>
            <Icon name={panels[key].icon} size={22} />{panels[key].name}
          </button>;
        })}
      </nav>
      <aside className="panel" id="inspector" hidden={!panelOpen} aria-label={title}>
        {panelOpen && <>
          <div className="panel-top" onPointerDown={event => {
            if (!compact.matches || (event.target as Element).closest('button')) return;
            start.current = event.clientY;
            event.currentTarget.setPointerCapture(event.pointerId);
          }} onPointerUp={event => {
            if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
            const delta = event.clientY - start.current;
            if (delta < -35) setLarge(true);
            if (delta > 35) large ? setLarge(false) : closePanel();
          }}>
            {parent && parent.id !== ROOT && tool('out', 'Вибрати групу навколо', () => select(parent.id, 'panel'))}
            <h2>{title}</h2>
            <button type="button" className="expand" aria-label={large ? 'Зменшити панель' : 'Розгорнути панель'} onClick={() => setLarge(!large)}><Icon name="open" size={18} /></button>
            {tool('close', 'Закрити панель', closePanel)}
          </div>
          <div className="panel-body" ref={box}>{panels[panel].show(selected)}</div>
        </>}
      </aside>
      {!mobile && panelOpen && <Splitter side="left" />}
      <Canvas />
      {!mobile && (inspector ? <aside className="panel properties" aria-label="Властивості" id="properties">
        <div className="panel-top">
          <Icon name={extra.length ? 'out' : node?.kind === 'image' && iconOf(node) ? 'icon' : node?.kind ?? 'tune'} size={18} />
          <h2>{extra.length ? `Вибрано · ${extra.length + 1}` : selected ? kindName(page, selected) : 'Властивості'}</h2>
          {tool('panel', 'Згорнути властивості', () => set({ inspector: false }))}
        </div>
        <div className="panel-body" ref={properties}><NodePanel key={selected} /></div>
        <Splitter side="right" />
      </aside> : <button type="button" className="reopen" aria-label="Відкрити властивості" title="Відкрити властивості" onClick={() => set({ inspector: true })}><Icon name="panel" /></button>)}

    </div>
  );
}

function Splitter({ side }: { side: 'left' | 'right' }) {
  const left = side === 'left';
  const min = left ? 246 : 292;
  const resize = (el: HTMLElement, size: number) => {
    el.closest<HTMLElement>('.editor')!.style.setProperty(left ? '--left' : '--right', Math.min(440, Math.max(min, size)) + 'px');
  };
  return <div className={'splitter ' + side} role="separator" aria-orientation="vertical" tabIndex={0}
    aria-label={left ? 'Ширина лівої панелі' : 'Ширина властивостей'}
    onPointerDown={event => event.currentTarget.setPointerCapture(event.pointerId)}
    onPointerMove={event => {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) resize(event.currentTarget, left ? event.clientX : innerWidth - event.clientX);
    }}
    onKeyDown={event => {
      if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      const rect = event.currentTarget.getBoundingClientRect();
      resize(event.currentTarget, (left ? rect.x + 4 : innerWidth - rect.x - 4) + (left === (event.key === 'ArrowRight') ? 16 : -16));
    }} />;
}
