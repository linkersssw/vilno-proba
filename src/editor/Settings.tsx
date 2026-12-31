import {
  appendBelow,
  findBelow,
  findNeighbor,
  findPartner,
  findPhoneLayout,
  placeApart,
  placeBeside,
  setButtonLook,
  setPhoneLayout,
  setText,
} from '../core/actions.ts';
import type { Page, PageElement } from '../core/page.ts';
import { Choice } from './Choice.tsx';
import { icons, kindIcons } from './icons.tsx';
import { kindNames, shortName, textOf } from './names.ts';

type Props = {
  page: Page;
  element: PageElement | null;
  onChange: (next: Page) => void;
  /** Кожна літера міняє сторінку, але в історії весь набір — один крок. */
  onType: (next: Page) => void;
  onTypingEnd: () => void;
  onClose: () => void;
};

export function Settings({ element, onClose, ...rest }: Props) {
  return (
    <aside className="panel settings" aria-label="Налаштування">
      <div className="panel-head">
        <h2>Налаштування</h2>
        {element && (
          <button className="icon-button panel-close" type="button" aria-label="Закрити налаштування" onClick={onClose}>
            {icons.close}
          </button>
        )}
      </div>
      {element ? (
        <Properties key={element.id} element={element} {...rest} />
      ) : (
        <p className="hint">Виберіть елемент на сторінці або в структурі. Тут з’являться його властивості.</p>
      )}
    </aside>
  );
}

type PropertiesProps = Omit<Props, 'element' | 'onClose'> & { element: PageElement };

function Properties({ page, element, onChange, onType, onTypingEnd }: PropertiesProps) {
  const { id } = element;
  const partner = findPartner(page, id);
  const neighbor = findNeighbor(page, id);
  const below = findBelow(page, id);
  const phoneLayout = findPhoneLayout(page, id);

  const field = {
    id: 'element-text',
    value: textOf(element),
    onChange: (event: { target: { value: string } }) => onType(setText(page, id, event.target.value)),
    onBlur: onTypingEnd,
  };

  return (
    <>
      <p className="settings-element">
        {kindIcons[element.kind]}
        {kindNames[element.kind]}
      </p>

      <div className={element.kind === 'button' ? 'field' : 'field field-tall'}>
        <label htmlFor={field.id}>{element.kind === 'photo' ? 'Що на фото' : 'Напис'}</label>
        {element.kind === 'button' ? <input {...field} type="text" /> : <textarea {...field} rows={2} />}
      </div>
      {element.kind === 'photo' && (
        <p className="hint">Цей опис почують незрячі. Його видно, якщо фото не завантажилось.</p>
      )}
      {element.kind === 'button' && (
        <div className="field">
          <span aria-hidden="true">Вигляд</span>
          <Choice
            label="Вигляд кнопки"
            value={element.look}
            onChange={(look) => onChange(setButtonLook(page, id, look))}
            options={[
              { value: 'filled', name: 'Залита' },
              { value: 'outlined', name: 'Контур' },
            ]}
          />
        </div>
      )}

      <hr />

      <div className="field">
        <span aria-hidden="true">У ряду</span>
        <Choice
          label="Місце в ряду"
          value={partner ? 'beside' : 'apart'}
          onChange={(place) => onChange(place === 'beside' ? placeBeside(page, id) : placeApart(page, id))}
          options={[
            { value: 'apart', name: 'Окремо' },
            { value: 'beside', name: 'Поруч', disabled: !partner && !neighbor },
          ]}
        />
      </div>
      <p className="hint" role="status">
        {partner
          ? '«Окремо» розділить ряд на всіх екранах'
          : neighbor
            ? `«Поруч» поставить у ряд із «${shortName(neighbor)}»`
            : 'Сусіди вже стоять по двоє. Спершу розведіть їх'}
      </p>
      {phoneLayout && (
        <div className="field field-phone">
          <span aria-hidden="true">На телефоні</span>
          <Choice
            label="Ряд на телефоні"
            value={phoneLayout}
            onChange={(layout) => onChange(setPhoneLayout(page, id, layout))}
            options={[
              { value: 'beside', name: 'Поруч' },
              { value: 'stacked', name: 'Одне під одним' },
            ]}
          />
        </div>
      )}
      {below && (
        <button className="settings-append" type="button" onClick={() => onChange(appendBelow(page, id))}>
          Додати знизу «{shortName(below)}»
        </button>
      )}
    </>
  );
}
