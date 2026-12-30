// Права панель: усе, що можна змінити в одному вибраному елементі.

import { change, parentOf, resetPhone, setContent, setLook, setPlace } from '../core/actions.ts';
import { CORNERS, FONTS, PALETTES, PHOTOS, STEP_NAME } from '../core/looks.ts';
import { flowOf, headerSpot, isOver, KIND_NAME, seen, type Device, type Item, type Look, type Page, type Place, type Side, type SiteLook, type Step } from '../core/model.ts';
import { titleOf } from './state.ts';
import { Choice, Field, Icon, kindIcon, Nine, Stepper, Toggle, type Option } from './ui.tsx';

type Commit = (page: Page, options?: { select?: string | null; tag?: string }) => void;

const STEPS = ([0, 1, 2, 3, 4, 5, 6] as Step[]).map((value) => ({ value, label: value === 0 ? '0' : STEP_NAME[value] }));

const TEXTS: Option<Look['text']>[] = [
  { value: 'huge', label: 'Дуже великий' },
  { value: 'title', label: 'Заголовок' },
  { value: 'heading', label: 'Малий заголовок' },
  { value: 'lead', label: 'Вступ' },
  { value: 'body', label: 'Звичайний' },
  { value: 'small', label: 'Дрібний' },
];

const FILLS: { value: Look['fill']; label: string }[] = [
  { value: 'none', label: 'Без тла' },
  { value: 'base', label: 'Як сторінка' },
  { value: 'soft', label: 'М’яке' },
  { value: 'card', label: 'Картка' },
  { value: 'accent', label: 'Яскраве' },
  { value: 'dark', label: 'Темне' },
  { value: 'glow', label: 'Світіння' },
  { value: 'photo', label: 'Фото' },
];

export function Inspector({ page, item, device, both, covered, onCommit, onOver }: {
  page: Page;
  item: Item;
  device: Device;
  both: boolean;
  covered: string | undefined;
  onCommit: Commit;
  onOver: () => void;
}) {
  const { place, look } = seen(item, device);
  const parent = parentOf(page, item.id);
  const flow = parent ? flowOf(parent, device) : 'page';
  const over = isOver(item, device);
  const phone = device === 'phone';
  const inHeader = parent?.role === 'header';

  const setP = (patch: Partial<Place>) => onCommit(setPlace(page, item.id, patch, device));
  const setL = (patch: Partial<Look>) => onCommit(setLook(page, item.id, patch, device));
  /** Те, що діє лише на телефоні, лежить поруч з основним: відмінністю воно бути не може. */
  const setBase = (patch: Partial<Place>) => onCommit(setPlace(page, item.id, patch, 'desktop'));
  const own = (...keys: (keyof Place | keyof Look)[]) =>
    phone && keys.some((key) => (item.phone.place && key in item.phone.place) || (item.phone.look && key in item.phone.look));
  const differs = Object.keys(item.phone).length > 0;

  return (
    <div className="inspector">
      <header className="who">
        <Icon name={kindIcon(item.kind, place.mode)} />
        <input
          aria-label="Назва в структурі"
          value={item.name === KIND_NAME[item.kind] ? titleOf(item) : item.name}
          onChange={(event) => onCommit(change(page, item.id, (one) => ({ ...one, name: event.target.value })), { tag: `name-${item.id}` })}
        />
      </header>

      <p className={`scope ${phone ? 'scope-phone' : ''}`}>
        <Icon name={phone ? 'phone' : 'desktop'} />
        {phone ? 'Розташування й вигляд міняєш лише на телефоні' : both ? 'Міняєш комп’ютер, телефон бере те саме' : 'Телефон візьме те саме'}
      </p>
      {phone && differs && (
        <button type="button" className="wide-button" onClick={() => onCommit(resetPhone(page, item.id))}>Скинути відмінності телефону</button>
      )}
      {covered && over && (
        <p className="notice"><Icon name="warn" /> Закриває текст, {covered}. Посунь або поверни в порядок.</p>
      )}

      <Content page={page} item={item} look={look} onCommit={onCommit} onLook={setL} ownText={own('text')} ownColor={own('color')} />

      {item.kind === 'box' && (
        <section>
          <h3>Як стоїть вміст</h3>
          {inHeaderRole(item) ? (
            <p className="hint">Шапка завжди ставить вміст рядом.</p>
          ) : (
            <Field label="Режим" changed={own('mode')}>
              <Choice
                value={place.mode}
                options={[
                  { value: 'column', label: 'Стовпчик', icon: 'column' },
                  { value: 'row', label: 'Ряд', icon: 'row' },
                  { value: 'grid', label: 'Сітка', icon: 'grid' },
                ]}
                onPick={(mode) => setP({ mode, ...(place.align === 'stretch' && mode === 'column' ? { align: 'start' } : {}) })}
              />
            </Field>
          )}
          {place.mode !== 'grid' && (
            <Field label="До якого краю" changed={own('align', 'along')}>
              <div className="nine-row">
                <Nine
                  x={place.mode === 'column' ? side(place.align) : place.along}
                  y={place.mode === 'column' ? place.along : side(place.align)}
                  onPick={(x, y) => setP(place.mode === 'column' ? { align: x, along: y } : { along: x, align: y })}
                />
                {place.mode === 'row' && (
                  <Toggle on={place.align === 'stretch'} label="Однакова висота" onChange={(on) => setP({ align: on ? 'stretch' : 'center' })} />
                )}
              </div>
            </Field>
          )}
          <Field label="Відступи від краю" changed={own('pad')}>
            <Choice value={place.pad} options={STEPS} onPick={(pad) => setP({ pad })} />
          </Field>
          <Field label="Проміжок між елементами" changed={own('gap')}>
            <Choice value={place.gap} options={STEPS} onPick={(gap) => setP({ gap })} />
          </Field>
        </section>
      )}

      <section>
        <h3>Розмір і місце</h3>
        {parent && !inHeader && flow !== 'grid' && item.kind !== 'line' && (
          <Field label="Ширина" changed={own('width')}>
            <Choice
              shape="widths"
              value={place.width}
              options={(['auto', 'full', '1/4', '1/3', '1/2', '2/3', '3/4'] as const).map((value) => ({ value, label: value === 'auto' ? 'За вмістом' : value === 'full' ? 'Уся' : value }))}
              onPick={(width) => setP({ width })}
            />
          </Field>
        )}
        {flow === 'grid' && !over && (
          <Field label="Місце в сітці" changed={own('span', 'rows')}>
            <Stepper label="Колонок із 12" value={place.span} min={1} max={12} onPick={(span) => setP({ span })} />
            <Stepper label="Рядків" value={place.rows} min={1} max={6} onPick={(rows) => setP({ rows })} />
          </Field>
        )}
        {item.kind === 'box' && item.role !== 'header' && (
          <Field label="Найменша висота" changed={own('height')}>
            <Choice
              value={place.height}
              options={[{ value: 'auto', label: 'За вмістом' }, { value: 'half', label: 'Пів екрана' }, { value: 'full', label: 'Екран' }]}
              onPick={(height) => setP({ height })}
            />
          </Field>
        )}
        {!parent && (
          <Field label="Ширина вмісту" changed={own('inner')}>
            <Choice
              value={place.inner}
              options={[{ value: 'narrow', label: 'Вузька' }, { value: 'normal', label: 'Звичайна' }, { value: 'wide', label: 'До країв' }]}
              onPick={(inner) => setP({ inner })}
            />
          </Field>
        )}
        {parent && !over && flow !== 'grid' && (
          <Field label="Відсунути від попереднього" changed={own('before')}>
            <Choice
              value={place.before}
              options={[{ value: 'none', label: 'Ні' }, { value: 'some', label: 'Трохи' }, { value: 'more', label: 'Більше' }, { value: 'edge', label: 'До краю' }]}
              onPick={(before) => setP({ before })}
            />
          </Field>
        )}
        {parent && !inHeader && (
          <>
            <Toggle
              on={place.over !== null}
              label="Поверх"
              hint="Кріпиться до краю й не штовхає сусідів"
              onChange={(on) => {
                setP({ over: on ? { x: 'end', y: 'start', dx: 0, dy: 0 } : null });
                if (on) onOver();
              }}
            />
            {over && place.over && (
              <Field label={`Кріпиться до «${titleOf(parent)}»`} changed={own('over')}>
                <div className="nine-row">
                  <Nine x={place.over.x} y={place.over.y} onPick={(x, y) => setP({ over: { x, y, dx: 0, dy: 0 } })} />
                  <div className="nudge">
                    <button type="button" aria-label="Зсунути вгору" onClick={() => setP({ over: { ...place.over!, dy: place.over!.dy - 1 } })}><Icon name="up" /></button>
                    <button type="button" aria-label="Зсунути ліворуч" onClick={() => setP({ over: { ...place.over!, dx: place.over!.dx - 1 } })}><Icon name="left" /></button>
                    <button type="button" aria-label="Зсунути праворуч" onClick={() => setP({ over: { ...place.over!, dx: place.over!.dx + 1 } })}><Icon name="right" /></button>
                    <button type="button" aria-label="Зсунути вниз" onClick={() => setP({ over: { ...place.over!, dy: place.over!.dy + 1 } })}><Icon name="down" /></button>
                  </div>
                </div>
              </Field>
            )}
          </>
        )}
      </section>

      {item.kind !== 'text' && item.kind !== 'line' && (
        <section>
          <h3>Вигляд</h3>
          {(item.kind === 'box' || item.kind === 'badge') && (
            <Field label="Тло" changed={own('fill')}>
              <div className="fills">
                {FILLS.filter(({ value }) => item.kind === 'box' || ['base', 'soft', 'card', 'accent', 'dark'].includes(value)).map(({ value, label }) => (
                  <button key={value} type="button" aria-pressed={look.fill === value} onClick={() => setL({ fill: value, ...(value === 'photo' && look.shade === 'none' ? { shade: 'some' } : {}) })}>
                    <i className={`swatch swatch-${value}`} style={swatch(value, page.site)} />
                    {label}
                  </button>
                ))}
              </div>
            </Field>
          )}
          {item.kind === 'box' && look.fill === 'photo' && (
            <>
              <Photos value={item.content.photo ?? 'window'} onPick={(photo) => onCommit(setContent(page, item.id, { photo }))} />
              <Field label="Затемнити фото" changed={own('shade')}>
                <Choice value={look.shade} options={[{ value: 'none', label: 'Ні' }, { value: 'some', label: 'Трохи' }, { value: 'strong', label: 'Сильно' }]} onPick={(shade) => setL({ shade })} />
              </Field>
            </>
          )}
          {item.kind === 'button' && (
            <Field label="Кнопка" changed={own('button')}>
              <Choice value={look.button} options={[{ value: 'filled', label: 'Залита' }, { value: 'outline', label: 'Контур' }, { value: 'plain', label: 'Лише текст' }]} onPick={(button) => setL({ button })} />
            </Field>
          )}
          {item.kind === 'photo' && flow !== 'grid' && (
            <Field label="Форма фото" changed={own('ratio')}>
              <Choice value={look.ratio} options={[{ value: 'free', label: 'Своя' }, { value: 'wide', label: 'Широка' }, { value: 'square', label: 'Квадрат' }, { value: 'tall', label: 'Висока' }]} onPick={(ratio) => setL({ ratio })} />
            </Field>
          )}
          {(item.kind === 'box' || item.kind === 'photo') && parent && (
            <Field label="Кути" changed={own('corners')}>
              <Choice value={look.corners} options={[{ value: 'none', label: 'Прямі' }, { value: 'site', label: 'Як на сайті' }, { value: 'round', label: 'Коло' }]} onPick={(corners) => setL({ corners })} />
            </Field>
          )}
          {item.kind !== 'button' && parent && (
            <Field label="Тінь" changed={own('shadow')}>
              <Choice value={look.shadow} options={[{ value: 'none', label: 'Немає' }, { value: 'soft', label: 'Легка' }, { value: 'strong', label: 'Сильна' }]} onPick={(shadow) => setL({ shadow })} />
            </Field>
          )}
          {(item.kind === 'badge' || item.kind === 'photo') && (
            <Field label="Нахил" changed={own('tilt')}>
              <Choice value={look.tilt} options={[{ value: -1, label: 'Ліворуч' }, { value: 0, label: 'Рівно' }, { value: 1, label: 'Праворуч' }]} onPick={(tilt) => setL({ tilt })} />
            </Field>
          )}
        </section>
      )}

      {!parent && item.kind === 'box' && (
        <section>
          <h3>Що це</h3>
          <Choice
            value={item.role}
            options={[{ value: 'plain', label: 'Звичайний' }, { value: 'header', label: 'Шапка' }, { value: 'footer', label: 'Підвал' }]}
            onPick={(role) => onCommit(change(page, item.id, (one) => ({ ...one, role, ...(role === 'header' ? { place: { ...one.place, mode: 'row', align: 'center' } } : {}) })))}
          />
          {item.role === 'header' && <Toggle on={item.place.sticky} label="Закріпити вгорі" hint="Видно в перегляді сайту" onChange={(sticky) => setBase({ sticky })} />}
        </section>
      )}

      {(parent || item.kind === 'box') && (
        <PhoneRules item={item} parent={parent} onBase={setBase} />
      )}
    </div>
  );
}

const inHeaderRole = (item: Item) => item.role === 'header';
const side = (align: Place['align']): Side | null => (align === 'stretch' ? null : align);

function PhoneRules({ item, parent, onBase }: { item: Item; parent: Item | undefined; onBase: (patch: Partial<Place>) => void }) {
  const folds = item.kind === 'box' && item.role !== 'header' && item.place.mode !== 'column';
  if (!parent && !folds) return null;
  return (
    <section>
      <h3>На телефоні</h3>
      {parent?.role === 'header' ? (
        <Field label="Де стоїть">
          <Choice value={headerSpot(parent, item)} options={[{ value: 'show', label: 'На виду' }, { value: 'menu', label: 'У меню' }, { value: 'hide', label: 'Сховати' }]} onPick={(onPhone) => onBase({ onPhone })} />
        </Field>
      ) : (
        parent && <Toggle on={item.place.onPhone === 'hide'} label="Сховати на телефоні" onChange={(hide) => onBase({ onPhone: hide ? 'hide' : 'auto' })} />
      )}
      {folds && (
        <Field label="Як стоїть вміст">
          <Choice shape="pairs" value={item.place.phoneFlow} options={[{ value: 'auto', label: 'Сам вирішує' }, { value: 'column', label: 'Стовпчик' }, { value: 'two', label: 'По дві' }, { value: 'row', label: 'Ряд' }]} onPick={(phoneFlow) => onBase({ phoneFlow })} />
        </Field>
      )}
      {parent && item.place.over && (
        <Field label="Закріплений поверх">
          <Choice value={item.place.overOnPhone} options={[{ value: 'keep', label: 'Лишити поверх' }, { value: 'flow', label: 'У порядок' }]} onPick={(overOnPhone) => onBase({ overOnPhone })} />
        </Field>
      )}
    </section>
  );
}

function Photos({ value, onPick }: { value: string; onPick: (photo: string) => void }) {
  return (
    <div className="photos">
      {Object.entries(PHOTOS).map(([key, photo]) => (
        <button key={key} type="button" aria-label={photo.name} title={photo.name} aria-pressed={key === value} onClick={() => onPick(key)}>
          <img src={photo.url} alt="" draggable={false} />
        </button>
      ))}
    </div>
  );
}

function Content({ page, item, look, onCommit, onLook, ownText, ownColor }: {
  page: Page;
  item: Item;
  look: Look;
  onCommit: Commit;
  onLook: (patch: Partial<Look>) => void;
  ownText: boolean;
  ownColor: boolean;
}) {
  if (item.kind === 'box' || item.kind === 'line') return null;
  const links = item.kind === 'text' || item.kind === 'button';
  return (
    <section>
      <h3>Вміст</h3>
      {item.kind === 'photo' && <Photos value={item.content.photo ?? ''} onPick={(photo) => onCommit(setContent(page, item.id, { photo }))} />}
      {item.content.text !== undefined && (
        <textarea aria-label="Текст" rows={item.kind === 'text' ? 3 : 1} value={item.content.text} onChange={(event) => onCommit(setContent(page, item.id, { text: event.target.value }), { tag: `text-${item.id}` })} />
      )}
      {item.kind === 'text' && (
        <>
          <Field label="Стиль" changed={ownText}>
            <Choice shape="pairs" value={look.text} options={TEXTS} onPick={(text) => onLook({ text })} />
          </Field>
          <Field label="Колір" changed={ownColor}>
            <Choice value={look.color} options={[{ value: 'auto', label: 'Звичайний' }, { value: 'muted', label: 'Тихіший' }, { value: 'accent', label: 'Яскравий' }]} onPick={(color) => onLook({ color })} />
          </Field>
        </>
      )}
      {links && (
        <label className="select">
          Куди веде
          <select value={item.content.to ?? ''} onChange={(event) => onCommit(setContent(page, item.id, { to: event.target.value }))}>
            <option value="">Нікуди</option>
            {page.items.map((block) => <option key={block.id} value={block.id}>{titleOf(block)}</option>)}
          </select>
        </label>
      )}
    </section>
  );
}

function swatch(fill: Look['fill'], site: SiteLook) {
  const color = PALETTES[site.palette] ?? PALETTES.dusk!;
  switch (fill) {
    case 'none': return {};
    case 'glow': return { background: `radial-gradient(circle at 50% 90%, ${color.accent}, ${color.dark} 75%)` };
    case 'photo': return { background: `url("${PHOTOS.window!.url}") center / cover` };
    default: return { background: color[fill] };
  }
}

/** Вигляд усього сайту: одна зміна видна в кожному блоці. */
export function SitePanel({ page, onCommit, onPalette }: { page: Page; onCommit: Commit; onPalette: () => void }) {
  const set = (site: Partial<SiteLook>) => {
    onCommit({ ...page, site: { ...page.site, ...site } });
    onPalette();
  };
  return (
    <section>
      <h3>Вигляд сайту</h3>
      <p className="hint">Міняється всюди одразу.</p>
      <Field label="Кольори">
        <div className="palettes">
          {Object.entries(PALETTES).map(([key, color]) => (
            <button key={key} type="button" aria-pressed={page.site.palette === key} onClick={() => set({ palette: key })}>
              <i style={{ background: color.base }}>
                <b style={{ background: color.dark }} />
                <b style={{ background: color.accent }} />
                <b style={{ background: color.soft }} />
              </i>
              {color.name}
            </button>
          ))}
        </div>
      </Field>
      <Field label="Шрифти">
        <div className="fonts">
          {Object.entries(FONTS).map(([key, font]) => (
            <button key={key} type="button" aria-pressed={page.site.fonts === key} onClick={() => set({ fonts: key })}>
              <b style={{ fontFamily: font.head, fontWeight: font.weight }}>Жук</b>
              {font.name}
            </button>
          ))}
        </div>
      </Field>
      <Field label="Кути">
        <Choice value={page.site.corners} options={Object.entries(CORNERS).map(([value, corner]) => ({ value, label: corner.name }))} onPick={(corners) => set({ corners })} />
      </Field>
    </section>
  );
}
