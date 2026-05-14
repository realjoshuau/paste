import "./env.js";
import { z } from "zod";

const envSchema = z.object({
  BASE_URL: z.string().url().default("http://localhost:3000"),
  DATABASE_URL: z.string().default("file:./dev.db"),
  DISCORD_CLIENT_ID: z.string().default(""),
  DISCORD_CLIENT_SECRET: z.string().default(""),
  DISCORD_REDIRECT_URI: z.string().url().default("http://localhost:3000/auth/discord/callback"),
  DISCORD_ALLOWED_USER_IDS: z.string().default(""),
  DISCORD_ALLOWED_GUILD_IDS: z.string().default(""),
  SESSION_SECRET: z.string().min(32).default("development-session-secret-change-me"),
  PORT: z.coerce.number().int().positive().default(3000)
});

function splitCsv(value: string): Set<string> {
  return new Set(
    value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean)
  );
}

const parsed = envSchema.parse(process.env);

export const config = {
  ...parsed,
  allowedUserIds: splitCsv(parsed.DISCORD_ALLOWED_USER_IDS),
  allowedGuildIds: splitCsv(parsed.DISCORD_ALLOWED_GUILD_IDS)
};

export function requireDiscordConfig() {
  if (!config.DISCORD_CLIENT_ID || !config.DISCORD_CLIENT_SECRET) {
    throw new Error("Discord OAuth is not configured. Set DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET.");
  }
}
