import { useId, type CSSProperties } from "react";
import { artInner, type ArtDef } from "@/assets/arcade/art";
import { cn } from "@/components/ui";

/** One piece of arcade art as inline SVG (for canvas games use `useSprites`). */
export function ArcadeArt({ art, size, label, className, style }: {
  art: ArtDef;
  /** Width in px. Leave it out to size with classes. */
  size?: number;
  label?: string;
  className?: string;
  style?: CSSProperties;
}) {
  const scope = useId();
  return (
    <svg
      viewBox={`0 0 ${art.w} ${art.h}`}
      width={size}
      height={size === undefined ? undefined : (size * art.h) / art.w}
      className={cn("overflow-visible", className)}
      style={style}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
      dangerouslySetInnerHTML={{ __html: artInner(art, scope) }}
    />
  );
}
