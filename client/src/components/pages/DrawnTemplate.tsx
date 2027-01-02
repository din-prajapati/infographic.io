import type { ReactNode } from 'react';
import { usePreview, type templatePreview } from '@/features/studio/previews';

export type TemplateDrawing = ReturnType<typeof templatePreview>;
const WIDTH = 640;

/** US-TPL-012 — gives a gallery card the finished design, as on the Studio wall. Its photo shows until that is drawn. */
export function DrawnTemplate({ photo, drawing, children }: { photo: string; drawing?: TemplateDrawing; children: (src: string) => ReactNode }) {
  const { src } = usePreview(drawing ? `${drawing.key}:${WIDTH}` : null, drawing?.build ?? (() => { throw new Error('No layout'); }), WIDTH);
  return <>{children(src ?? photo)}</>;
}
