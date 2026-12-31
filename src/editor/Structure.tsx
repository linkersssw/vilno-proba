import type { Column, Page, PageElement } from '../core/page.ts';
import { icons, kindIcons } from './icons.tsx';
import { shortName } from './names.ts';

type Props = {
  page: Page;
  selectedId: string | null;
  onSelect: (elementId: string) => void;
  onClose: () => void;
};

export function Structure({ page, selectedId, onSelect, onClose }: Props) {
  function renderItem(element: PageElement) {
    return (
      <li key={element.id}>
        <button
          className="tree-item"
          type="button"
          aria-pressed={element.id === selectedId}
          onClick={() => onSelect(element.id)}
        >
          {kindIcons[element.kind]}
          <span>{shortName(element)}</span>
        </button>
      </li>
    );
  }

  function renderSide(name: string, column: Column | undefined) {
    return (
      <div className="tree-side">
        <p>{name}</p>
        <ul aria-label={name}>{column?.map(renderItem)}</ul>
      </div>
    );
  }

  return (
    <aside className="panel structure" aria-label="Структура сторінки">
      <div className="panel-head">
        <h2>Структура сторінки</h2>
        <button className="icon-button panel-close" type="button" aria-label="Закрити структуру" onClick={onClose}>
          {icons.close}
        </button>
      </div>
      {page.blocks.map((block) => (
        <details className="tree-block" key={block.id} open>
          <summary>
            {icons.chevron}
            {block.name}
          </summary>
          <ul>
            {block.rows.map(({ columns }) =>
              columns.length === 1 ? (
                columns[0]?.map(renderItem)
              ) : (
                <li className="tree-pair" key={columns[0]?.[0]?.id}>
                  {renderSide('Ліворуч', columns[0])}
                  {renderSide('Праворуч', columns[1])}
                </li>
              ),
            )}
          </ul>
        </details>
      ))}
    </aside>
  );
}
