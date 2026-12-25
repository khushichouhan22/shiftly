import { useEffect, useRef, type RefObject } from "react";
import { artDocument, type ArtDef } from "@/assets/arcade/art";

export interface Sprite {
  readonly image: HTMLCanvasElement | ImageBitmap;
  readonly w: number;
  readonly h: number;
  readonly pad: number;
}

/** Room for shadows and sticker edges, in art units. */
const PAD = 16;

async function makeSprite(art: ArtDef, width: number): Promise<Sprite> {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const px = Math.ceil(((width * (art.w + PAD * 2)) / art.w) * dpr);
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(artDocument(art, PAD, px))}`;
  await img.decode();
  const image = document.createElement("canvas");
  image.width = px;
  image.height = Math.ceil((px * (art.h + PAD * 2)) / (art.w + PAD * 2));
  image.getContext("2d")?.drawImage(img, 0, 0, image.width, image.height);
  // A bitmap stays on the graphics chip; a canvas can be uploaded again on every frame.
  const bitmap = await createImageBitmap(image).catch(() => image);
  return { image: bitmap, w: art.w, h: art.h, pad: PAD };
}

const ready = new WeakMap<ArtDef, Map<number, Promise<Sprite>>>();
let queue: Promise<unknown> = Promise.resolve();
let waiting = 0;

/** True until every picture asked for is drawn: the countdown waits for it. */
export function spritesLoading(): boolean {
  return waiting > 0;
}

/**
 * Turns SVG art into a ready bitmap once, so a frame never has to run SVG filters. `width` is the largest size drawn, in CSS px.
 * Pictures are made one after the other (all at once is too much for a small phone) and kept for the next run.
 */
export function loadSprite(art: ArtDef, width: number): Promise<Sprite> {
  const sizes = ready.get(art) ?? new Map<number, Promise<Sprite>>();
  ready.set(art, sizes);
  const known = sizes.get(width);
  if (known) return known;
  waiting += 1;
  const sprite = queue.then(() => makeSprite(art, width));
  queue = sprite
    .catch(() => sizes.delete(width))
    // Give the page a moment between two pictures.
    .then(() => new Promise((done) => setTimeout(done)))
    .then(() => {
      waiting -= 1;
    });
  sizes.set(width, sprite);
  return sprite;
}

export type SpriteSet<K extends string> = Partial<Record<K, Sprite>>;

/** Loads a fixed set of art in the order of its keys: put what the start screen shows first. The set must be made once, outside the component. `sprites.current[name]` is undefined until that one is ready, so check before drawing. */
export function useSprites<K extends string>(set: Readonly<Record<K, { readonly art: ArtDef; readonly width: number }>>): RefObject<SpriteSet<K>> {
  const sprites = useRef<SpriteSet<K>>({});
  useEffect(() => {
    let active = true;
    for (const name of Object.keys(set) as K[]) {
      const { art, width } = set[name];
      loadSprite(art, width)
        .then((sprite) => {
          if (active) sprites.current[name] = sprite;
        })
        .catch((error: unknown) => console.error(`Arcade art "${name}" could not be drawn`, error));
    }
    return () => {
      active = false;
    };
  }, [set]);
  return sprites;
}

export interface DrawOptions {
  /** Radians. */
  readonly rotate?: number;
  /** Squash and stretch around the anchor. */
  readonly scaleX?: number;
  readonly scaleY?: number;
  readonly alpha?: number;
  /** Which point of the art sits on x, y: 0,0 top left, 0.5,0.5 middle (default), 0.5,1 feet. */
  readonly anchorX?: number;
  readonly anchorY?: number;
}

/** Draws a sprite `width` CSS px wide with its anchor on x, y. */
export function drawSprite(ctx: CanvasRenderingContext2D, sprite: Sprite | undefined, x: number, y: number, width: number, options: DrawOptions = {}): void {
  if (!sprite) return;
  const { rotate = 0, scaleX = 1, scaleY = 1, alpha = 1, anchorX = 0.5, anchorY = 0.5 } = options;
  const k = width / sprite.w;
  ctx.save();
  ctx.translate(x, y);
  if (rotate) ctx.rotate(rotate);
  ctx.scale(k * scaleX, k * scaleY);
  ctx.globalAlpha *= alpha;
  ctx.drawImage(
    sprite.image,
    -sprite.w * anchorX - sprite.pad,
    -sprite.h * anchorY - sprite.pad,
    sprite.w + sprite.pad * 2,
    sprite.h + sprite.pad * 2,
  );
  ctx.restore();
}
