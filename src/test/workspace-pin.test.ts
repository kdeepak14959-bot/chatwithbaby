import { describe, expect, it } from "vitest";
import { isValidWorkspacePin } from "@/lib/workspace-pin";

describe("workspace PIN validation", () => {
  it("accepts exactly four numeric digits", () => {
    expect(isValidWorkspacePin("4826")).toBe(true);
  });

  it("rejects PINs that are not four numeric digits", () => {
    expect(isValidWorkspacePin("482")).toBe(false);
    expect(isValidWorkspacePin("48a6")).toBe(false);
  });
});
