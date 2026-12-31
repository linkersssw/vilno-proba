import { useState, type KeyboardEvent, type MouseEvent } from 'react';
import { findNeighbor, findPartner, placeApart, placeBeside } from '../core/actions.ts';
import type { PageElement } from '../core/page.ts';
import { PageView } from '../core/PageView.tsx';
import { samplePage } from './samplePage.ts';
import './editor.css';

const kindNames: Record<PageElement['kind'], string> = {
  heading: 'Заголовок',
  text: 'Текст',
  button: 'Кнопка',
};

export function Editor() {
  const [page, setPage] = useState(samplePage);
  const [selected, setSelected] = useState<PageElement | null>(null);

  const partner = selected && findPartner(page, selected.id);
  const neighbor = selected && findNeighbor(page, selected.id);

  function deselectOnEmptyPlace(event: MouseEvent) {
    if (!(event.target as Element).closest('button')) setSelected(null);
  }

  function deselectOnEscape(event: KeyboardEvent) {
    if (event.key !== 'Escape') return;
    // Кнопка дії зараз зникне. Без цього людина з клавіатурою опинилася б на початку сторінки.
    event.currentTarget.querySelector<HTMLElement>('.editor-pick[aria-pressed="true"]')?.focus();
    setSelected(null);
  }

  return (
    <div className="editor" onKeyDown={deselectOnEscape}>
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

      <div className="editor-bar" role="toolbar" aria-label="Дії з елементом">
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
        {selected && (
          <button
            className="editor-action"
            type="button"
            disabled={!partner && !neighbor}
            onClick={() => setPage(partner ? placeApart(page, selected.id) : placeBeside(page, selected.id))}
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
  );
}
