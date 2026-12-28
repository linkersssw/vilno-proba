import type { Run } from './model';

/* Текст зберігаємо шматками, а не HTML: чужий код зі вставленого тексту просто нема куди записати. */

export type Mark = 'bold' | 'italic';

const sameLook = (a: Run, b: Run) => !a.bold === !b.bold && !a.italic === !b.italic && (a.link ?? '') === (b.link ?? '');

export function join(runs: Run[]): Run[] {
  const out: Run[] = [];
  for (const run of runs) {
    if (!run.text) continue;
    const last = out.at(-1);
    if (last && sameLook(last, run)) out[out.length - 1] = { ...last, text: last.text + run.text };
    else out.push(run);
  }
  return out;
}

export const sameRuns = (a: Run[], b: Run[]) => a.length === b.length && a.every((run, i) => run.text === b[i]!.text && sameLook(run, b[i]!));

/** Три частини: до позначеного, позначене, після. */
function cut(runs: Run[], from: number, to: number): [Run[], Run[], Run[]] {
  const parts: [Run[], Run[], Run[]] = [[], [], []];
  let at = 0;
  for (const run of runs) {
    const a = Math.max(0, Math.min(run.text.length, from - at));
    const b = Math.max(0, Math.min(run.text.length, to - at));
    parts[0].push({ ...run, text: run.text.slice(0, a) });
    parts[1].push({ ...run, text: run.text.slice(a, b) });
    parts[2].push({ ...run, text: run.text.slice(b) });
    at += run.text.length;
  }
  return [join(parts[0]), join(parts[1]), join(parts[2])];
}

export function replaceRange(runs: Run[], from: number, to: number, text: string): Run[] {
  const [before, , after] = cut(runs, from, to);
  const { text: _, link: __, ...look } = before.at(-1) ?? after[0] ?? { text: '' };
  return join([...before, { ...look, text }, ...after]);
}

export function hasMark(runs: Run[], from: number, to: number, mark: Mark): boolean {
  const inside = cut(runs, from, to)[1];
  return inside.length > 0 && inside.every(run => run[mark]);
}

export function toggleMark(runs: Run[], from: number, to: number, mark: Mark): Run[] {
  const on = !hasMark(runs, from, to, mark);
  const [before, inside, after] = cut(runs, from, to);
  return join([...before, ...inside.map(({ [mark]: _, ...run }) => (on ? { ...run, [mark]: true as const } : run)), ...after]);
}

export function setLink(runs: Run[], from: number, to: number, link: string): Run[] {
  const [before, inside, after] = cut(runs, from, to);
  return join([...before, ...inside.map(({ link: _, ...run }) => (link ? { ...run, link } : run)), ...after]);
}

export const linkAt = (runs: Run[], from: number, to: number) => cut(runs, from, to)[1].find(run => run.link)?.link ?? '';

/** Рядки: кожен стане абзацом або пунктом переліку. */
export function linesOf(runs: Run[]): Run[][] {
  const lines: Run[][] = [[]];
  for (const run of runs) {
    run.text.split('\n').forEach((text, i) => {
      if (i) lines.push([]);
      if (text) lines.at(-1)!.push({ ...run, text });
    });
  }
  return lines;
}
