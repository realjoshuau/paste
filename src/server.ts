import "./types.js";
import path from "node:path";
import { createHash, randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";

import fastifyFormbody from "@fastify/formbody";
import fastifySecureSession from "@fastify/secure-session";
import fastifyStatic from "@fastify/static";
import Fastify, { type FastifyReply, type FastifyRequest } from "fastify";
import { nanoid } from "nanoid";
import { PrismaClient, Privacy } from "@prisma/client";
import { canViewPaste, isAllowedUser, isExpired } from "./access.js";
import { config, requireDiscordConfig } from "./config.js";
import { expiryFromPreset, expiryLabel, expiryPresets } from "./expiry.js";
import { escapeHtml, html } from "./html.js";
import { languageLabel, languages, normalizeLanguage } from "./prism.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, "..");
const prisma = new PrismaClient();


type DiscordUser = {
  id: string;
  username: string;
  global_name?: string | null;
  avatar?: string | null;
};

type DiscordGuild = {
  id: string;
};

function sessionKey(): Buffer {
  return createHash("sha256").update(config.SESSION_SECRET).digest();
}

function currentUser(request: FastifyRequest) {
  const user = request.session.get("user");
  return user?.allowed ? user : null;
}

function requireUser(request: FastifyRequest, reply: FastifyReply) {
  const user = currentUser(request);
  if (!user) {
    reply.redirect("/");
    return null;
  }

  return user;
}

function layout(options: {
  title: string;
  user?: ReturnType<typeof currentUser>;
  body: string;
  noindex?: boolean;
}) {
  const user = options.user;
  return html`<!doctype html>
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        ${options.noindex ? '<meta name="robots" content="noindex" />' : ""}
        <title>${escapeHtml(options.title)} · gated pastebin</title>
        <link rel="stylesheet" href="/styles/app.css" />
        <link rel="stylesheet" href="/vendor/prismjs/themes/prism-tomorrow.css" />
        <script src="/vendor/htmx/htmx.min.js" defer></script>
        <script src="/vendor/prismjs/prism.js" defer></script>
        <script src="/vendor/prismjs/plugins/autoloader/prism-autoloader.js" defer></script>
        <script src="/scripts/app.js" defer></script>
      </head>
      <body>
        <div class="shell">
          <header class="topbar">
            <a class="brand" href="/">pastebin</a>
            <nav class="nav">
              ${user ? `<span class="user">${escapeHtml(user.username)}</span><form action="/logout" method="post"><button type="submit">logout</button></form>` : ""}
            </nav>
          </header>
          <main>${options.body}</main>
        </div>
      </body>
    </html>`;
}

function loginPage(message?: string) {
  return layout({
    title: "login",
    body: html`<section class="login-grid">
      <div class="panel login-panel">
        <p class="kicker"></p>
        <h1>/mnt/pastes/</h1>
        <p class="muted">(use your Discord account to access)</p>
        ${message ? `<p class="notice">${escapeHtml(message)}</p>` : ""}
        <a class="button primary" href="/auth/discord">login with discord</a>
      </div>
      <div class="panel terminal-panel" aria-hidden="true">
        <pre><code>NOTICE: lets all love lain
        </code></pre>
      </div>
    </section>`
  });
}

function pasteForm() {
  const languageOptions = languages
    .map(([value, label]) => `<option value="${escapeHtml(value)}">${escapeHtml(label)}</option>`)
    .join("");
  const expiryOptions = expiryPresets
    .map(([value, label]) => `<option value="${escapeHtml(value)}">${escapeHtml(label)}</option>`)
    .join("");

  return html`<form class="panel paste-form" action="/pastes" method="post">
    <div class="form-row two">
      <label>
        <span>title</span>
        <input name="title" maxlength="120" placeholder="untitled snippet" />
      </label>
      <label>
        <span>syntax</span>
        <select name="language">${languageOptions}</select>
      </label>
    </div>
    <label>
      <span>paste</span>
      <textarea name="content" rows="14" required spellcheck="false" placeholder="paste code or text here"></textarea>
    </label>
    <div class="form-row three">
      <label>
        <span>expiry</span>
        <select name="expiry">${expiryOptions}</select>
      </label>
      <label>
        <span>privacy</span>
        <select name="privacy">
          <option value="UNLISTED">unlisted</option>
          <option value="PUBLIC">public</option>
          <option value="PRIVATE">private</option>
        </select>
      </label>
      <button class="primary" type="submit">create paste</button>
    </div>
  </form>`;
}

function dashboardPage(user: NonNullable<ReturnType<typeof currentUser>>, pastes: Array<{
  id: string;
  title: string;
  language: string;
  privacy: Privacy;
  expiresAt: Date | null;
  createdAt: Date;
}>) {
  const rows = pastes
    .map((paste) => {
      const expired = isExpired(paste.expiresAt);
      return html`<a class="paste-row ${expired ? "expired" : ""}" href="/p/${escapeHtml(paste.id)}">
        <span class="paste-title">${escapeHtml(paste.title)}</span>
        <span>${escapeHtml(languageLabel(paste.language))}</span>
        <span>${escapeHtml(paste.privacy.toLowerCase())}</span>
        <span>${escapeHtml(expired ? "expired" : expiryLabel(paste.expiresAt))}</span>
      </a>`;
    })
    .join("");

  return layout({
    title: "home",
    user,
    body: html`<section class="workspace-grid">
      <div>
        <div class="section-head">
          <p class="kicker">new buffer</p>
          <h1>Create paste</h1>
        </div>
        ${pasteForm()}
      </div>
      <aside class="panel paste-list">
        <div class="section-head compact">
          <p class="kicker">home</p>
          <h2>Your pastes</h2>
        </div>
        ${rows || '<p class="muted empty">No pastes yet.</p>'}
      </aside>
    </section>`
  });
}

function pastePage(
  paste: {
    id: string;
    title: string;
    content: string;
    language: string;
    privacy: Privacy;
    expiresAt: Date | null;
    createdAt: Date;
    owner: { username: string };
  },
  user: ReturnType<typeof currentUser>
) {
  const noindex = paste.privacy !== "PUBLIC";
  return layout({
    title: paste.title,
    user,
    noindex,
    body: html`<article class="paste-view">
      <header class="panel paste-meta">
        <div>
          <p class="kicker">${escapeHtml(paste.privacy.toLowerCase())}</p>
          <h1>${escapeHtml(paste.title)}</h1>
        </div>
        <div class="meta-stack">
          <span>${escapeHtml(languageLabel(paste.language))}</span>
          <span>${escapeHtml(expiryLabel(paste.expiresAt))}</span>
          <span>by ${escapeHtml(paste.owner.username)}</span><br />
          <a class="button" href="/p/${escapeHtml(paste.id)}/raw">raw</a>
        </div>
      </header>
      <pre class="code-panel"><code class="language-${escapeHtml(paste.language)}">${escapeHtml(paste.content)}</code></pre>
    </article>`
  });
}

function errorPage(statusCode: number, title: string, message: string, user?: ReturnType<typeof currentUser>) {
  return layout({
    title,
    user,
    noindex: true,
    body: html`<section class="panel state-panel">
      <p class="kicker">${statusCode}</p>
      <h1>${escapeHtml(title)}</h1>
      <p class="muted">${escapeHtml(message)}</p>
      <a class="button" href="/">home</a>
    </section>`
  });
}

async function fetchDiscordProfile(code: string) {
  const tokenResponse = await fetch("https://discord.com/api/oauth2/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: config.DISCORD_CLIENT_ID,
      client_secret: config.DISCORD_CLIENT_SECRET,
      grant_type: "authorization_code",
      code,
      redirect_uri: config.DISCORD_REDIRECT_URI
    })
  });

  if (!tokenResponse.ok) {
    throw new Error("Discord token exchange failed.");
  }

  const token = (await tokenResponse.json()) as { access_token: string };
  const headers = { authorization: `Bearer ${token.access_token}` };
  const [userResponse, guildsResponse] = await Promise.all([
    fetch("https://discord.com/api/users/@me", { headers }),
    fetch("https://discord.com/api/users/@me/guilds", { headers })
  ]);

  if (!userResponse.ok || !guildsResponse.ok) {
    throw new Error("Discord profile fetch failed.");
  }

  return {
    user: (await userResponse.json()) as DiscordUser,
    guilds: (await guildsResponse.json()) as DiscordGuild[]
  };
}

export function buildServer() {
  const app = Fastify({ logger: true });

  app.register(fastifyFormbody);
  app.register(fastifySecureSession, {
    key: sessionKey(),
    cookie: {
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      secure: config.BASE_URL.startsWith("https://")
    }
  });
  app.register(fastifyStatic, {
    root: path.join(rootDir, "public"),
    prefix: "/"
  });
  app.register(fastifyStatic, {
    root: path.join(rootDir, "node_modules/prismjs"),
    prefix: "/vendor/prismjs/",
    decorateReply: false
  });
  app.register(fastifyStatic, {
    root: path.join(rootDir, "node_modules/htmx.org/dist"),
    prefix: "/vendor/htmx/",
    decorateReply: false
  });

  app.get("/", async (request, reply) => {
    const user = currentUser(request);
    if (!user) {
      return reply.type("text/html").send(loginPage());
    }

    const pastes = await prisma.paste.findMany({
      where: { ownerId: user.id },
      orderBy: { createdAt: "desc" },
      take: 50
    });
    return reply.type("text/html").send(dashboardPage(user, pastes));
  });

  app.get("/auth/discord", async (request, reply) => {
    try {
      requireDiscordConfig();
    } catch (error) {
      return reply.code(500).type("text/html").send(loginPage((error as Error).message));
    }

    const state = randomBytes(16).toString("hex");
    request.session.set("oauthState", state);
    const params = new URLSearchParams({
      client_id: config.DISCORD_CLIENT_ID,
      redirect_uri: config.DISCORD_REDIRECT_URI,
      response_type: "code",
      scope: "identify guilds",
      state
    });

    return reply.redirect(`https://discord.com/oauth2/authorize?${params.toString()}`);
  });

  app.get("/auth/discord/callback", async (request, reply) => {
    const query = request.query as { code?: string; state?: string };
    const expectedState = request.session.get("oauthState");

    if (!query.code || !query.state || query.state !== expectedState) {
      return reply.code(400).type("text/html").send(errorPage(400, "Invalid login", "The Discord login attempt could not be verified."));
    }

    try {
      const profile = await fetchDiscordProfile(query.code);
      console.log("Discord profile fetched:", profile);
      const allowed = isAllowedUser({
        userId: profile.user.id,
        guildIds: profile.guilds.map((guild) => guild.id),
        allowedUserIds: config.allowedUserIds,
        allowedGuildIds: config.allowedGuildIds
      });

      if (!allowed) {
        console.warn("Unauthorized login attempt for user ID:", profile.user.id);
        request.session.delete();
        return reply.code(403).type("text/html").send(errorPage(403, "Access denied", "Your Discord account is not allowed to use this pastebin."));
      }

      console.log("User allowed to log in:", profile.user.id);

      const username = profile.user.global_name || profile.user.username;
      const savedUser = await prisma.user.upsert({
        where: { id: profile.user.id },
        update: { username, avatar: profile.user.avatar ?? null },
        create: { id: profile.user.id, username, avatar: profile.user.avatar ?? null }
      });

      console.log("User record upserted in database:", savedUser);

      request.session.set("user", {
        id: savedUser.id,
        username: savedUser.username,
        avatar: savedUser.avatar,
        allowed: true
      });
      console.log("User session established for user ID:", savedUser.id);

      return reply.redirect("/");
    } catch (error) {
      request.log.error(error);
      return reply.code(502).type("text/html").send(errorPage(502, "Discord unavailable", "Login failed while talking to Discord."));
    }
  });

  app.post("/logout", async (request, reply) => {
    request.session.delete();
    return reply.redirect("/");
  });

  app.post("/pastes", async (request, reply) => {
    const user = requireUser(request, reply);
    if (!user) {
      return;
    }

    const body = request.body as {
      title?: string;
      content?: string;
      language?: string;
      expiry?: string;
      privacy?: string;
    };
    const content = String(body.content ?? "").trimEnd();
    if (!content.trim()) {
      return reply.code(400).type("text/html").send(errorPage(400, "Paste is empty", "Paste content is required.", user));
    }

    const privacy = Object.values(Privacy).includes(body.privacy as Privacy) ? (body.privacy as Privacy) : Privacy.UNLISTED;
    const paste = await prisma.paste.create({
      data: {
        id: nanoid(10),
        title: String(body.title || "untitled snippet").trim().slice(0, 120) || "untitled snippet",
        content,
        language: normalizeLanguage(body.language),
        privacy,
        expiresAt: expiryFromPreset(body.expiry ?? "never"),
        ownerId: user.id
      }
    });

    return reply.redirect(`/p/${paste.id}`);
  });

  app.get("/p/:id/raw", async (request, reply) => {
    const user = currentUser(request);
    const params = request.params as { id: string };
    const paste = await prisma.paste.findUnique({
      where: { id: params.id },
      select: {
        content: true,
        privacy: true,
        expiresAt: true
      }
    });

    if (!paste) {
      return reply.code(404).type("text/plain").send("Paste not found.");
    }

    if (!canViewPaste(paste.privacy, paste.expiresAt, Boolean(user))) {
      return reply.code(404).type("text/plain").send("Paste unavailable.");
    }

    return reply.type("text/plain; charset=utf-8").send(paste.content);
  });

  app.get("/p/:id", async (request, reply) => {
    const user = currentUser(request);
    const params = request.params as { id: string };
    const paste = await prisma.paste.findUnique({
      where: { id: params.id },
      include: { owner: { select: { username: true } } }
    });

    if (!paste) {
      return reply.code(404).type("text/html").send(errorPage(404, "Paste not found", "No paste exists at this URL.", user));
    }

    if (!canViewPaste(paste.privacy, paste.expiresAt, Boolean(user))) {
      const message = isExpired(paste.expiresAt)
        ? "This paste has expired."
        : "This paste is private to allowed app users.";
      return reply.code(404).type("text/html").send(errorPage(404, "Paste unavailable", message, user));
    }

    return reply.type("text/html").send(pastePage(paste, user));
  });

  app.setNotFoundHandler((request, reply) => {
    return reply.code(404).type("text/html").send(errorPage(404, "Not found", "That route does not exist.", currentUser(request)));
  });

  return app;
}

if (process.env.NODE_ENV !== "test") {
  const app = buildServer();
  app.listen({ host: "0.0.0.0", port: config.PORT }).catch((error) => {
    app.log.error(error);
    process.exit(1);
  });
}
