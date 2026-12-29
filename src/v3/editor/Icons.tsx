import { icons } from '../core/icons';
import type { ImageNode } from '../core/model';
import * as ops from '../core/ops';
import { change, get } from './store';

/** Значок стає на місце фото. Перший раз беремо колір акценту: так він помітний на будь-якій темі. */
function pick(node: ImageNode, name: string) {
  const { page } = get();
  const next = ops.setPhotos(page, node.id, [{ src: `icon:${name}`, alt: node.src.startsWith('icon:') ? node.alt : '', focus: [50, 50] }]);
  change(node.src.startsWith('icon:') || node.look.color ? next : ops.setLook(next, node.id, 'desktop', { color: 'accent' }));
}

export function Icons({ node }: { node: ImageNode }) {
  return (
    <div className="icons" role="group" aria-label="Значок">
      {Object.entries(icons).map(([key, { name, path }]) => (
        <button type="button" key={key} aria-label={name} title={name} aria-pressed={node.src === `icon:${key}`} onClick={() => pick(node, key)}>
          <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d={path} /></svg>
        </button>
      ))}
    </div>
  );
}
