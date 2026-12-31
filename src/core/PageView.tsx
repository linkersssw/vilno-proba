import { Fragment, type ReactNode } from 'react';
import type { Page, PageElement } from './page.ts';
import './page.css';

type Props = {
  page: Page;
  /** Редактор обгортає кожен елемент своїм, а сам показ про редактор не знає. */
  wrapElement?: (element: PageElement, content: ReactNode) => ReactNode;
};

export function PageView({ page, wrapElement = (_, content) => content }: Props) {
  return (
    <div className="page">
      {page.blocks.map((block) => (
        <section className="page-block" key={block.id}>
          {block.rows.map((row) => (
            <div
              className={row.phone === 'stacked' ? 'page-row page-row-stacked' : 'page-row'}
              key={row.columns[0]?.[0]?.id}
            >
              {row.columns.map((column) => (
                <div
                  className={
                    column.length === 1 && column[0]?.kind === 'photo'
                      ? 'page-column page-column-photo'
                      : column.every(({ kind }) => kind === 'button')
                        ? 'page-column page-column-hug'
                        : 'page-column'
                  }
                  key={column[0]?.id}
                >
                  {column.map((element) => (
                    <Fragment key={element.id}>{wrapElement(element, <ElementView element={element} />)}</Fragment>
                  ))}
                </div>
              ))}
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}

function ElementView({ element }: { element: PageElement }) {
  switch (element.kind) {
    case 'photo':
      return <img className="page-photo" src={element.src} alt={element.alt} />;
    case 'heading':
      return <h1 className="page-heading">{element.text}</h1>;
    case 'text':
      return <p className="page-text">{element.text}</p>;
    case 'button':
      return (
        <button className={`page-button page-button-${element.look}`} type="button">
          {element.text}
        </button>
      );
  }
}
