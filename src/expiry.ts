export const expiryPresets = [
  ["never", "Never"],
  ["10m", "10 minutes"],
  ["1h", "1 hour"],
  ["1d", "1 day"],
  ["1w", "1 week"],
  ["30d", "30 days"]
] as const;

const durations: Record<string, number | null> = {
  never: null,
  "10m": 10 * 60 * 1000,
  "1h": 60 * 60 * 1000,
  "1d": 24 * 60 * 60 * 1000,
  "1w": 7 * 24 * 60 * 60 * 1000,
  "30d": 30 * 24 * 60 * 60 * 1000
};

export function expiryFromPreset(preset: unknown, now = new Date()): Date | null {
  if (typeof preset !== "string" || !(preset in durations)) {
    throw new Error("Invalid expiry preset.");
  }

  const duration = durations[preset];
  return duration === null ? null : new Date(now.getTime() + duration);
}

export function expiryLabel(expiresAt: Date | null | undefined): string {
  if (!expiresAt) {
    return "Never expires";
  }

  return `Expires ${expiresAt.toLocaleString()}`;
}
