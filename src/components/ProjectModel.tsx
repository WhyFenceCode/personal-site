/**
 * A 3D model on a project page (frontmatter `model: /models/<name>.glb`, file in public/models/), pinned beside the
 * story. The viewer itself is scripts/model-viewer.ts, shared with ::model{…} placed in Markdown.
 * See docs/writing/3d-models.md for exporting a model from Fusion.
 */
import { useEffect, useRef, useState } from 'react';
import { mountModel, type ModelState } from '../scripts/model-viewer';

/** fill: take the height of the parent (e.g. a pinned side panel) instead of a fixed 16:9-ish box. */
/** angle: where the model starts, in degrees (the project's `modelAngle`, same as its project card). */
type Props = { src: string; title: string; hint: string; fill?: boolean; angle?: { turn: number; tilt: number } };

export default function ProjectModel({ src, title, hint, fill = false, angle = { turn: 54, tilt: 26 } }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<ModelState>('loading');

  useEffect(() => mountModel(host.current!, { src, fill, angle, onState: setState }), [src, fill, angle.turn, angle.tilt]);

  return (
    <figure className="model" aria-label={`3D model: ${title}`}>
      <div ref={host} className="model-stage" />
      <figcaption className="mono muted">{state === 'error' ? `Couldn't load ${src}` : state === 'loading' ? 'Loading model…' : hint}</figcaption>
    </figure>
  );
}
