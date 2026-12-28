import type { MouseEvent, ReactNode } from 'react';
import type { Spot } from './App';
import { blockName, FOOTER, HEADER, type ContactsBlock, type Draft, type Offer, type PageBlock } from './types';

const SPACE = '\u00a0';

function price({ price: amount, isStartingPrice }: Offer) {
  if (amount === null) return '';
  if (amount === 0 && !isStartingPrice) return 'Безкоштовно';
  return `${isStartingPrice ? `від${SPACE}` : ''}${String(amount).replace(/\B(?=(\d{3})+$)/g, SPACE)}${SPACE}грн`;
}

function duration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours && `${hours}${SPACE}год`, rest && `${rest}${SPACE}хв`].filter(Boolean).join(' ');
}

const hasContacts = (block: ContactsBlock) => !!(block.phone.trim() || block.email.trim() || block.links.some(link => link.title.trim()));

interface Props { draft: Draft; spot: Spot; pick: (block: string, field?: string) => void }

/** Те, що побачить відвідувач. Розмітка така сама, як у Vilno (src/Rendering), плюс позначки, куди натиснули. */
export function PageView({ draft: { content, offers }, spot, pick }: Props) {
  const contacts = content.blocks.find((block): block is ContactsBlock => block.type === 'contacts' && block.enabled && hasContacts(block));

  function click(event: MouseEvent<HTMLElement>) {
    event.preventDefault();
    const target = event.target as Element;
    const goTo = target.closest<HTMLElement>('[data-goto]')?.dataset.goto;
    if (goTo) return pick(goTo);
    const block = target.closest<HTMLElement>('[data-block]')?.dataset.block;
    if (block) pick(block, target.closest<HTMLElement>('[data-field]')?.dataset.field);
  }

  const block = (id: string, name: string) => ({ 'data-block': id, 'data-name': name, 'data-open': spot.block === id || undefined });
  const field = (name: string) => ({ 'data-field': name, 'data-now': spot.field === name || undefined });

  return (
    <div onClick={click}>
      <header {...block(HEADER, 'Шапка')}>
        <Polish />
        <div className="intro">
          <h1 {...field('name')}>{content.name.trim() || <Empty>Ваше ім’я</Empty>}</h1>
          {content.tagline.trim() && <p {...field('tagline')}>{content.tagline}</p>}
          {contacts && <a className="contact-link" href="#contact" data-goto={contacts.id}>Зв’язатися</a>}
        </div>
      </header>
      <main>
        {content.blocks.filter(item => item.enabled).map(item => (
          <section key={item.id} {...block(item.id, blockName(item))}>
            {item.title.trim() && <h2 {...field(`${item.id}.title`)}>{item.title}</h2>}
            {inside(item)}
          </section>
        ))}
      </main>
      {content.footer.trim() && <footer {...block(FOOTER, 'Низ сторінки')} ><span {...field('footer')}>{content.footer}</span></footer>}
    </div>
  );

  function inside(item: PageBlock) {
    switch (item.type) {
      case 'about':
        return <p className="text" {...field(`${item.id}.text`)}>{item.text.trim() || <Empty>Тут буде ваш текст</Empty>}</p>;
      case 'services':
        return offers.length === 0 ? <Empty>Тут будуть послуги й ціни</Empty> : (
          <ul className="services">
            {offers.map((offer, i) => (
              <li key={offer.id}>
                <span {...field(`offers.${i}.title`)}>{offer.title.trim() || <Empty>Назва послуги</Empty>}</span>
                {offer.price !== null && <b {...field(`offers.${i}.price`)}>{price(offer)}</b>}
                {!!offer.durationMinutes && <small {...field(`offers.${i}.duration`)}>{duration(offer.durationMinutes)}</small>}
              </li>
            ))}
          </ul>
        );
      case 'contacts':
        return !hasContacts(item) ? <Empty>Тут будуть телефон і месенджери</Empty> : (
          <ul className="contacts">
            {item.phone.trim() && <li><a href="#" {...field(`${item.id}.phone`)}>{item.phone}</a></li>}
            {item.email.trim() && <li><a href="#" {...field(`${item.id}.email`)}>{item.email}</a></li>}
            {item.links.map((link, i) => link.title.trim() && <li key={i}><a href="#" {...field(`${item.id}.links.${i}.title`)}>{link.title}</a></li>)}
          </ul>
        );
    }
  }
}

function Empty({ children }: { children: ReactNode }) {
  return <span className="empty">{children}</span>;
}

/** Замість фото, доки його немає: палітра лаків на нігтиках. */
function Polish() {
  const nails = [['#c98f8a', 44], ['#a5525c', 20], ['#5b2e3a', 0], ['#8a6a5c', 16], ['#d9b9a8', 40]] as const;
  return (
    <svg className="polish" viewBox="0 0 320 340" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Палітра лаків">
      <rect width="320" height="340" fill="#e6d5ce" />
      {nails.map(([color, y], i) => (
        <g key={color} transform={`translate(${24 + i * 56} ${70 + y})`}>
          <path d="M0 60C0 18 8 0 24 0s24 18 24 60v130H0z" fill={color} />
          <path d="M10 62c0-24 3-38 9-46" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="5" strokeLinecap="round" />
        </g>
      ))}
      <rect y="250" width="320" height="90" fill="#f6ede8" />
    </svg>
  );
}
