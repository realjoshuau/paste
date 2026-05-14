export type AccessInput = {
  userId: string;
  guildIds: string[];
  allowedUserIds: Set<string>;
  allowedGuildIds: Set<string>;
};

export function isAllowedUser(input: AccessInput): boolean {
  if (input.allowedUserIds.has(input.userId)) {
    return true;
  }

  return input.guildIds.some((guildId) => input.allowedGuildIds.has(guildId));
}

export function isExpired(expiresAt: Date | null | undefined, now = new Date()): boolean {
  return Boolean(expiresAt && expiresAt <= now);
}

export type PastePrivacy = "PUBLIC" | "UNLISTED" | "PRIVATE";

export function canViewPaste(
  privacy: PastePrivacy,
  expiresAt: Date | null | undefined,
  viewerIsAllowed: boolean,
  now = new Date()
): boolean {
  if (isExpired(expiresAt, now)) {
    return false;
  }

  if (privacy === "PRIVATE") {
    return viewerIsAllowed;
  }

  return true;
}
