import { describe, expect, it } from "vitest";
import { pathnameToTab } from "./AppTabBar";

describe("pathnameToTab", () => {
  it("highlights training tab on /assignments", () => {
    expect(pathnameToTab("/assignments")).toBe("training");
    expect(pathnameToTab("/assignments/123")).toBe("training");
    expect(pathnameToTab("/training")).toBe("training");
    expect(pathnameToTab("/arcade")).toBe("training");
    expect(pathnameToTab("/games")).toBe("training");
    expect(pathnameToTab("/")).toBe("home");
  });
});
