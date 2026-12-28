export function slider(root: HTMLElement, initial?: number, onFrame?: (index: number) => void): {
  show(index: number): void;
  destroy(): void;
};
