import { describe, expect, it } from "vitest";
import { expiryFromPreset } from "../src/expiry.js";

describe("expiry presets", () => {
  const now = new Date("2026-05-13T10:00:00Z");

  it("supports never", () => {
    expect(expiryFromPreset("never", now)).toBeNull();
  });

  it("converts preset durations to timestamps", () => {
    expect(expiryFromPreset("10m", now)?.toISOString()).toBe("2026-05-13T10:10:00.000Z");
    expect(expiryFromPreset("1h", now)?.toISOString()).toBe("2026-05-13T11:00:00.000Z");
    expect(expiryFromPreset("1d", now)?.toISOString()).toBe("2026-05-14T10:00:00.000Z");
  });

  it("rejects unknown presets", () => {
    expect(() => expiryFromPreset("forever-ish", now)).toThrow("Invalid expiry preset.");
  });
});
