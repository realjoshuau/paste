import "@fastify/secure-session";

export type SessionUser = {
  id: string;
  username: string;
  avatar: string | null;
  allowed: boolean;
};

declare module "@fastify/secure-session" {
  interface SessionData {
    user?: SessionUser;
    oauthState?: string;
  }
}
