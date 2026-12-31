import { useEffect, useState, type MouseEvent } from 'react';
import { findNeighbor, findPartner, placeApart, placeBeside } from '../core/actions.ts';
import { canRedo, canUndo, emptyHistory, record, redo, undo } from '../core/history.ts';
import type { Page, PageElement } from '../core/page.ts';
import { PageView } from '../core/PageView.tsx';
import { samplePage } from './samplePage.ts';
import './editor.css';

const kindNames: Record<PageElement['kind'], string> = {
  heading: 'Заголовок',
  text: 'Текст',
  button: 'Кнопка',
};

export function Editor() {
  const [page, setPage] = useState<Page>(samplePage);
  const [history, setHistory] = useState(emptyHistory);
  const [selected, setSelected] = useState<PageElement | null>(null);

  const partner = selected && findPartner(page, selected.id);
  const neighbor = selected && findNeighbor(page, selected.id);

  // Кожна дія спершу кладе теперішню сторінку в історію — тоді її можна відмінити.
  function act(action: (page: Page, elementId: string) => Page) {
    if (!selected) return;
    const next = action(page, selected.id);
    if (next === page) return;
    setHistory(record(history, page, next));
    setPage(next);
  }

  function handleUndo() {
    const step = undo(history, page);
    if (!step) return;
    setHistory(step.history);
    setPage(step.page);
  }

  function handleRedo() {
    const step = redo(history, page);
    if (!step) return;
    setHistory(step.history);
    setPage(step.page);
  }

  function deselectOnEmptyPlace(event: MouseEvent) {
    if (!(event.target as Element).closest('button')) setSelected(null);
  }

  // Слухаємо вікно, а не панель: після клацання по порожньому місцю фокус іде на body,
  // і клавіатура має працювати й тоді. Слухач без залежностей — завжди зі свіжим станом.
  useEffect(() => {
    function onWindowKeyDown(event: globalThis.KeyboardEvent) {
      // Скасувати й повернути працюють і з клавіатури, як скрізь.
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        if (event.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') {
        event.preventDefault();
        handleRedo();
        return;
      }
      if (event.key !== 'Escape') return;
      // Кнопка дії зараз зникне. Без цього людина з клавіатурою опинилася б на початку сторінки.
      document.querySelector<HTMLElement>('.editor-pick[aria-pressed="true"]')?.focus();
      setSelected(null);
    }
    window.addEventListener('keydown', onWindowKeyDown);
    return () => window.removeEventListener('keydown', onWindowKeyDown);
  });

  return (
    <div className="editor">
      <main className="editor-canvas" onClick={deselectOnEmptyPlace}>
        <PageView
          page={page}
          wrapElement={(element, content) => (
            <div className={element.id === neighbor?.id ? 'editor-element editor-element-neighbor' : 'editor-element'}>
              {/* Кнопка сайту в редакторі не натискається: торкання вибирає її, як і будь-який елемент. */}
              <div inert>{content}</div>
              <button
                className="editor-pick"
                type="button"
                aria-label={`${kindNames[element.kind]}: ${element.text}`}
                aria-pressed={element.id === selected?.id}
                onClick={() => setSelected(element)}
              />
            </div>
          )}
        />
      </main>

      <div className="editor-bar" role="toolbar" aria-label="Дії зі сторінкою">
        <p className="editor-status" role="status">
          {selected ? (
            <>
              <strong>{kindNames[selected.kind]}</strong>
              <span>
                {partner
                  ? `Стоїть поруч із «${partner.text}»`
                  : neighbor
                    ? `Стане поруч із «${neighbor.text}»`
                    : 'Сусіди вже стоять по двоє. Спершу розведіть їх'}
              </span>
            </>
          ) : (
            'Торкніться елемента на сторінці'
          )}
        </p>
        <div className="editor-buttons">
          <button
            className="editor-history"
            type="button"
            aria-label="Скасувати останню дію"
            title="Скасувати (Ctrl+Z)"
            disabled={!canUndo(history)}
            onClick={handleUndo}
          >
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <path d="M3 7v6h6" />
              <path d="M21 17a9 9 0 0 0-15-6.7L3 13" />
            </svg>
          </button>
          <button
            className="editor-history"
            type="button"
            aria-label="Повернути відмінену дію"
            title="Повернути (Ctrl+Y)"
            disabled={!canRedo(history)}
            onClick={handleRedo}
          >
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <path d="M21 7v6h-6" />
              <path d="M3 17a9 9 0 0 1 15-6.7L21 13" />
            </svg>
          </button>
          {selected && (
            <button
              className="editor-action"
              type="button"
              disabled={!partner && !neighbor}
              onClick={() => act(partner ? placeApart : placeBeside)}
            >
              <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
                {partner ? (
                  <path d="M3 3h14v5.5H3zM3 11.5h14V17H3z" />
                ) : (
                  <path d="M3 3h5.5v14H3zM11.5 3H17v14h-5.5z" />
                )}
              </svg>
              {partner ? 'Окремо' : 'Поруч'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
