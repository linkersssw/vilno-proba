import type { ReactNode } from 'react';
import type { PageElement } from '../core/page.ts';

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      {children}
    </svg>
  );
}

export const icons = {
  undo: (
    <Icon>
      <path d="M8 5 4 9l4 4M4 9h10a5 5 0 0 1 0 10h-3" />
    </Icon>
  ),
  redo: (
    <Icon>
      <path d="m16 5 4 4-4 4M20 9H10a5 5 0 0 0 0 10h3" />
    </Icon>
  ),
  computer: (
    <Icon>
      <path d="M3 4.5h18v11.5H3zM8 20h8M12 16v4" />
    </Icon>
  ),
  phone: (
    <Icon>
      <path d="M7 2.5h10v19H7zM11 18.5h2" />
    </Icon>
  ),
  structure: (
    <Icon>
      <path d="M4 6h16M8 12h12M8 18h12M4 12h.01M4 18h.01" />
    </Icon>
  ),
  close: (
    <Icon>
      <path d="m6 6 12 12M18 6 6 18" />
    </Icon>
  ),
  chevron: (
    <Icon>
      <path d="m8 10 4 4 4-4" />
    </Icon>
  ),
};

export const kindIcons: Record<PageElement['kind'], ReactNode> = {
  photo: (
    <Icon>
      <path d="M4 5h16v14H4zM4 16l4.5-4.5 4 4 2.5-2.5 5 5M15.5 9h.01" />
    </Icon>
  ),
  heading: (
    <Icon>
      <path d="M5 8V5h14v3M12 5v14M9 19h6" />
    </Icon>
  ),
  text: (
    <Icon>
      <path d="M4 6h16M4 12h16M4 18h10" />
    </Icon>
  ),
  button: (
    <Icon>
      <path d="M6 7.5h12a3 3 0 0 1 3 3v3a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-3a3 3 0 0 1 3-3zM8.5 12h7" />
    </Icon>
  ),
};

export function Logo() {
  return (
    <span className="logo">
      <svg viewBox="0 0 32 32" width="24" height="24" aria-hidden="true">
        {[0, 36, 72, 108, 144].map((angle) => (
          <ellipse key={angle} cx="16" cy="16" rx="4" ry="16" fill="#ffc438" transform={`rotate(${angle} 16 16)`} />
        ))}
        <circle cx="16" cy="16" r="4.5" fill="#fff" />
      </svg>
      Vilno
    </span>
  );
}
