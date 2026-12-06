import { describe, expect, it } from "vitest";
import { getSavedAppearance } from "@/lib/appearance";

describe("saved appearance", () => {
  it("restores dark mode when it was selected", () => {
    expect(getSavedAppearance("dark")).toBe("dark");
  });

  it("uses light mode for an empty or invalid saved value", () => {
    expect(getSavedAppearance(null)).toBe("light");
    expect(getSavedAppearance("midnight")).toBe("light");
  });
});