import { Choice } from './Choice.tsx';
import { icons, Logo } from './icons.tsx';

export type View = 'computer' | 'phone';

type Props = {
  siteName: string;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  view: View;
  onViewChange: (view: View) => void;
  structureOpen: boolean;
  onStructureToggle: () => void;
};

export function TopBar(props: Props) {
  return (
    <header className="topbar">
      <div className="topbar-start">
        <Logo />
        <span className="topbar-site topbar-site-start">{props.siteName}</span>
        {/* aria-disabled, а не disabled: вимкнена кнопка губить фокус, щойно крок був останній. */}
        <button
          className="icon-button"
          type="button"
          aria-label="Скасувати останню дію"
          title="Скасувати (Ctrl+Z)"
          aria-disabled={!props.canUndo}
          onClick={props.onUndo}
        >
          {icons.undo}
        </button>
        <button
          className="icon-button"
          type="button"
          aria-label="Повернути відмінену дію"
          title="Повернути (Ctrl+Y)"
          aria-disabled={!props.canRedo}
          onClick={props.onRedo}
        >
          {icons.redo}
        </button>
      </div>

      <span className="topbar-site topbar-site-middle">{props.siteName}</span>
      <div className="topbar-view">
        <Choice
          label="Як показати сторінку"
          value={props.view}
          onChange={props.onViewChange}
          options={[
            { value: 'computer', name: 'Комп’ютер', icon: icons.computer },
            { value: 'phone', name: 'Телефон', icon: icons.phone },
          ]}
        />
      </div>

      <div className="topbar-end">
        <button
          className="topbar-structure"
          type="button"
          aria-expanded={props.structureOpen}
          aria-label="Структура сторінки"
          onClick={props.onStructureToggle}
        >
          {icons.structure}
          <span>Структура</span>
        </button>
      </div>
    </header>
  );
}
