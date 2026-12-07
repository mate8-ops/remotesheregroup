import { describe, expect, it } from "vitest";
import { homeDestination } from "./home-destination";

describe("homepage view", () => {
  it("takes website entry, Home, and logo visitors to the original remote-work landing page when enabled", () => {
    expect(homeDestination(true)).toBe("remote-work");
  });
  it("keeps the storefront homepage when remote work is disabled", () => {
    expect(homeDestination(false)).toBe("storefront");
  });
  it("waits for the saved setting instead of flashing the wrong homepage", () => {
    expect(homeDestination(null)).toBeNull();
  });
});