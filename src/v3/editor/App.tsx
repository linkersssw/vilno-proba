import { useEffect, useRef, type ReactNode } from 'react';
import { ROOT } from '../core/model';
import { isTop } from '../core/ops';
import { samples } from '../core/samples';
import { AddPanel } from './AddPanel';
import { Canvas } from './Canvas';
import './editor.css';
import { Flower, Icon, type IconName } from './Icon';
import { LookPanel } from './LookPanel';
import { NodePanel } from './NodePanel';
import { download, preview } from './publish';
import { get, note, onKey, openSample, redo, set, undo, useEditor, type Panel } from './store';
import { TreePanel } from './TreePanel';

const panels: Record<Panel, { name: string; icon: IconName; show: () => ReactNode }> = {
  add: { name: 'Додати', icon: 'plus', show: () => <AddPanel /> },
  tree: { name: 'Будова', icon: 'tree', show: () => <TreePanel /> },
  node: { name: 'Налаштувати', icon: 'tune', show: () => <NodePanel /> },
  look: { name: 'Вигляд', icon: 'look', show: () => <LookPanel /> },
};
const failed = () => note('Не вдалося зібрати сторінку. Спробуйте ще раз.');

export function App() {
  const state = useEditor();
  const { page, panel, device, sample, saved, past, future, selected, target } = state;
  const kind = panel === 'node' && selected ? page.nodes[selected]?.kind : undefined;
  /** Натиснули «Додати секцію» на сторінці — одразу показуємо готові секції, а не початок панелі. */
  const wantsSection = panel === 'add' && !!target && ('parent' in target ? target.parent === ROOT : isTop(page, target.beside));
  const box = useRef<HTMLElement>(null);

  useEffect(() => {
    // Файл, який упустили повз сторінку, браузер відкрив би замість редактора.
    const stop = (event: DragEvent) => event.preventDefault();
    addEventListener('keydown', onKey);
    addEventListener('dragover', stop);
    addEventListener('drop', stop);
    return () => { removeEventListener('keydown', onKey); removeEventListener('dragover', stop); removeEventListener('drop', stop); };
  }, []);
  // Перейшли до такого самого елемента — панель лишається на місці: зручно міняти одне й те саме в кількох.
  useEffect(() => { box.current?.scrollTo(0, 0); }, [panel, kind]);
  // Додали секцію — теж: можна одразу взяти наступну.
  useEffect(() => {
    const ready = wantsSection && box.current?.querySelector<HTMLElement>('#ready');
    if (ready) box.current!.scrollTo(0, ready.offsetTop - 14);
  }, [wantsSection]);

  // Інший екран — інша висота всього. Без цього вибране втекло б з очей.
  const show = (next: typeof device) => set({ device: next, reveal: selected ? { id: selected } : null });
  const tool = (icon: IconName, label: string, run: () => void, extra: { off?: boolean; on?: boolean } = {}) => (
    <button type="button" aria-label={label} title={label} disabled={extra.off} aria-pressed={extra.on} onClick={run}><Icon name={icon} /></button>
  );
  return (
    <div className="editor">
      <header className="top">
        <h1><Flower /><span>Vilno</span></h1>
        <select aria-label="Приклад сторінки" value={sample} onChange={event => openSample(event.target.value)}>
          {Object.entries(samples).map(([key, item]) => <option key={key} value={key}>{item.name}</option>)}
        </select>
        <p className="state" role="status">{saved ? 'Збережено' : 'Зберігаємо…'}</p>
        <div className="tools">
          {tool('undo', 'Скасувати, Ctrl+Z', undo, { off: !past.length })}
          {tool('redo', 'Повторити, Ctrl+Y', redo, { off: !future.length })}
        </div>
        <div className="tools is-switch" role="group" aria-label="Як показати сторінку">
          {tool('desktop', 'Комп’ютер', () => show('desktop'), { on: device === 'desktop' })}
          {tool('phone', 'Телефон', () => show('phone'), { on: device === 'phone' })}
        </div>
        <div className="tools">
          {tool('save', 'Завантажити сторінку файлом', () => void download(get().page).catch(failed))}
          <button type="button" className="main" onClick={() => void preview(get().page).catch(failed)}>Переглянути</button>
        </div>
      </header>
      <nav className="rail" aria-label="Панелі">
        {(Object.keys(panels) as Panel[]).map(key => <button type="button" key={key} aria-pressed={key === panel} onClick={() => set({ panel: key })}><Icon name={panels[key].icon} size={22} />{panels[key].name}</button>)}
      </nav>
      <aside className="panel" ref={box} aria-label={panels[panel].name}>{panels[panel].show()}</aside>
      <Canvas />
      {state.note && <p className="note" role="status">{state.note.text}{state.note.action && <button type="button" onClick={state.note.action.run}>{state.note.action.label}</button>}</p>}
    </div>
  );
}
