/** In development, lets a test script read the game's world as `window.__arcade`. Does nothing in production. */
export function exposeWorld(world: unknown): void {
  if (process.env.NODE_ENV === "development") (window as { __arcade?: unknown }).__arcade = world;
}
