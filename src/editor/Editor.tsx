import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { findBelow, findElement, findNeighbor } from '../core/actions.ts';
import { canRedo, canUndo, emptyHistory, record, redo, undo } from '../core/history.ts';
import type { Page } from '../core/page.ts';
import { PageView } from '../core/PageView.tsx';
import { kindNames, textOf } from './names.ts';
import { samplePage, siteName } from './samplePage.ts';
import { Settings } from './Settings.tsx';
import { historyShortcut } from './shortcuts.ts';
import { Structure } from './Structure.tsx';
import { TopBar, type View } from './TopBar.tsx';
import './editor.css';

/** Ширина, на якій показуємо сторінку для комп’ютера. Далі зменшуємо її до вільного місця. */
const COMPUTER_WIDTH = 1080;
const CANVAS_PADDING = 32;

function selectedPick() {
  return document.querySelector<HTMLElement>('.pick[aria-pressed="true"]');
}

function showSelected() {
  selectedPick()?.scrollIntoView({ block: 'nearest' });
}

export function Editor() {
  const [page, setPage] = useState<Page>(samplePage);
  const [history, setHistory] = useState(emptyHistory);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [view, setView] = useState<View>('computer');
  // На телефоні структура й налаштування — нижні панелі, відкрита лише одна.
  const [structureOpen, setStructureOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const canvas = useRef<HTMLElement>(null);

  const selected = selectedId === null ? null : findElement(page, selectedId);
  const preview = selected && (findBelow(page, selected.id) ?? findNeighbor(page, selected.id));

  useLayoutEffect(() => {
    if (!canvas.current) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setZoom(Math.min(1, (entry.contentRect.width - CANVAS_PADDING) / COMPUTER_WIDTH));
      // Полотно меншає, коли відкрилася нижня панель чи клавіатура телефону.
      showSelected();
    });
    observer.observe(canvas.current);
    return () => observer.disconnect();
  }, []);

  // Дія може прибрати кнопку або переставити елемент, на якому стояв фокус.
  // Тоді повертаємо людину з клавіатурою до вибраного елемента.
  const hadKeyboardFocus = useRef(false);
  useLayoutEffect(() => {
    if (hadKeyboardFocus.current && document.activeElement === document.body) selectedPick()?.focus();
    hadKeyboardFocus.current = false;
  }, [page]);

  // У структурі могли вибрати елемент за краєм екрана, а дія — переставити його далі.
  useEffect(showSelected, [page, selectedId, view, zoom]);

  function showPage(next: Page) {
    hadKeyboardFocus.current = document.activeElement?.matches('button:focus-visible') ?? false;
    setPage(next);
  }

  const typing = useRef(false);

  function change(next: Page) {
    typing.current = false;
    if (next === page) return;
    setHistory(record(history, page, next));
    showPage(next);
  }

  function type(next: Page) {
    if (next === page) return;
    if (!typing.current) setHistory(record(history, page, next));
    typing.current = true;
    showPage(next);
  }

  function travel(step: ReturnType<typeof undo>) {
    typing.current = false;
    if (!step) return;
    setHistory(step.history);
    showPage(step.page);
  }

  function select(elementId: string) {
    setSelectedId(elementId);
    setStructureOpen(false);
  }

  function closePanels() {
    setSelectedId(null);
    setStructureOpen(false);
  }

  function deselectOnEmptyPlace(event: MouseEvent) {
    if (!(event.target as Element).closest('button')) closePanels();
  }

  // Слухаємо вікно, а не панель: після клацання по порожньому місцю фокус іде на body,
  // і клавіатура має працювати й тоді. Слухач без залежностей — завжди зі свіжим станом.
  useEffect(() => {
    function onWindowKeyDown(event: KeyboardEvent) {
      const shortcut = historyShortcut(event);
      if (shortcut) {
        event.preventDefault();
        travel(shortcut === 'undo' ? undo(history, page) : redo(history, page));
        return;
      }
      if (event.key !== 'Escape') return;
      selectedPick()?.focus();
      closePanels();
    }
    window.addEventListener('keydown', onWindowKeyDown);
    return () => window.removeEventListener('keydown', onWindowKeyDown);
  });

  const sheet = structureOpen ? 'structure' : selected ? 'settings' : 'none';

  return (
    <div className="editor" data-view={view} data-sheet={sheet}>
      <TopBar
        siteName={siteName}
        canUndo={canUndo(history)}
        canRedo={canRedo(history)}
        onUndo={() => travel(undo(history, page))}
        onRedo={() => travel(redo(history, page))}
        view={view}
        onViewChange={setView}
        structureOpen={structureOpen}
        onStructureToggle={() => setStructureOpen(!structureOpen)}
      />

      <Structure
        page={page}
        selectedId={selectedId}
        onSelect={select}
        onClose={() => setStructureOpen(false)}
      />

      <main
        className="canvas"
        ref={canvas}
        style={{ '--zoom': zoom, '--computer-width': `${COMPUTER_WIDTH}px` } as CSSProperties}
        onClick={deselectOnEmptyPlace}
      >
        <PageView
          page={page}
          wrapElement={(element, content) => (
            <div className={element.id === preview?.id ? 'element element-next' : 'element'}>
              {/* Кнопка сайту в редакторі не натискається: торкання вибирає її, як і будь-який елемент. */}
              <div inert>{content}</div>
              <button
                className="pick"
                type="button"
                aria-label={`${kindNames[element.kind]}: ${textOf(element)}`}
                aria-pressed={element.id === selectedId}
                onClick={() => select(element.id)}
              />
            </div>
          )}
        />
      </main>

      <Settings
        page={page}
        element={selected}
        onChange={change}
        onType={type}
        onTypingEnd={() => {
          typing.current = false;
        }}
        onClose={closePanels}
      />
    </div>
  );
}
