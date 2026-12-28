/** The design tokens of `src/styles/tokens.css` for canvas drawing, plus soft companions for the game scenes. */
export const PALETTE = {
  cream: "#f2ece3",
  paper: "#fbf7f0",
  ink: "#3b0d12",
  inkSoft: "#7a5a5d",
  lime: "#d4de3a",
  lav: "#bdb2f5",
  lavInk: "#7a68e0",
  red: "#e0352b",
  sky: "#a9c7ec",
  peach: "#f7c9a8",
  muted: "#e6ddd0",
  gold: "#f5b83d",
  flame: "#f0642a",
  white: "#ffffff",
  // Lighter and deeper steps of the same colours, for shading.
  limeDeep: "#a3ad1c",
  lavSoft: "#ded8fb",
  skySoft: "#d6e5f7",
  skyDeep: "#6f9fdc",
  peachSoft: "#fce4d2",
  peachDeep: "#eba377",
  creamDeep: "#d9cdbb",
} as const;

/** `PALETTE` colour with transparency, e.g. `alpha(PALETTE.ink, 0.2)`. */
export function alpha(hex: string, a: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

export const CONFETTI: readonly string[] = [PALETTE.lime, PALETTE.lav, PALETTE.peach, PALETTE.sky, PALETTE.gold, PALETTE.flame];
