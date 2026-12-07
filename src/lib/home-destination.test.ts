import { describe, expect, it } from "vitest";
import { homeDestination } from "./home-destination";

describe("homepage destination", () => {
  it("takes website entry, Home, and logo visitors to remote work when enabled", () => {
    expect(homeDestination(true)).toBe("/careers");
  });
  it("keeps the storefront homepage when remote work is disabled", () => {
    expect(homeDestination(false)).toBe("/");
  });
  it("waits for the saved setting instead of flashing the wrong homepage", () => {
    expect(homeDestination(null)).toBeNull();
  });
});