import { describe, expect, it } from "vitest";
import { canViewPaste, isAllowedUser, isExpired } from "../src/access.js";

describe("access gates", () => {
  it("allows a configured Discord user id", () => {
    expect(
      isAllowedUser({
        userId: "123",
        guildIds: [],
        allowedUserIds: new Set(["123"]),
        allowedGuildIds: new Set()
      })
    ).toBe(true);
  });

  it("allows membership in a configured guild id", () => {
    expect(
      isAllowedUser({
        userId: "123",
        guildIds: ["guild-a", "guild-b"],
        allowedUserIds: new Set(),
        allowedGuildIds: new Set(["guild-b"])
      })
    ).toBe(true);
  });

  it("denies users with no matching user or guild id", () => {
    expect(
      isAllowedUser({
        userId: "123",
        guildIds: ["guild-a"],
        allowedUserIds: new Set(["456"]),
        allowedGuildIds: new Set(["guild-b"])
      })
    ).toBe(false);
  });

  it("blocks expired pastes", () => {
    const now = new Date("2026-05-13T10:00:00Z");
    expect(isExpired(new Date("2026-05-13T09:59:59Z"), now)).toBe(true);
    expect(canViewPaste("PUBLIC", new Date("2026-05-13T09:59:59Z"), true, now)).toBe(false);
  });

  it("allows public and unlisted pastes without a logged-in user", () => {
    expect(canViewPaste("PUBLIC", null, false)).toBe(true);
    expect(canViewPaste("UNLISTED", null, false)).toBe(true);
  });

  it("requires an allowed logged-in user for private pastes", () => {
    expect(canViewPaste("PRIVATE", null, false)).toBe(false);
    expect(canViewPaste("PRIVATE", null, true)).toBe(true);
  });
});
