import { renderSvgInner, type Gradient } from "../svg-art";

/**
 * One piece of arcade art: static SVG markup in a `w` x `h` box, in the same style as
 * `objects.ts` and `stickers.ts`. It may use every gradient and filter of `svg-art.ts`
 * (`url(#gGold)`, `url(#drop)`, `url(#sticker)`, `url(#soft)`) plus its own `gradients`.
 */
export interface ArtDef {
  readonly w: number;
  readonly h: number;
  readonly body: string;
  readonly gradients?: Readonly<Record<string, Gradient>>;
}

export function artInner(art: ArtDef, scope: string): string {
  return renderSvgInner(art.body, scope, art.gradients);
}

/** A complete SVG document, for drawing the art on a canvas. `pad` keeps shadows and halos from being cut. */
export function artDocument(art: ArtDef, pad: number, widthPx: number): string {
  const w = art.w + pad * 2;
  const h = art.h + pad * 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-pad} ${-pad} ${w} ${h}" width="${widthPx}" height="${(widthPx * h) / w}">${artInner(art, "s")}</svg>`;
}
