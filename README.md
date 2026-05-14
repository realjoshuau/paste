# paste

vibecoded pastebin app that supports syntax highlighting, paste visibility controls, expiry settings, and user authentication via discord.

# setup

0. ensure you have nodejs (latest LTS version) and `npm` (or `pnpm`/`yarn` preferably) installed
1. copy `.env.example` to `.env` and fill in the values
2. run `npm install`
3. run `npm run prisma:deploy` to set up the database
4. run `npm run build` to build the app
5. run `npm start` to start the server
6. use `nginx` (or caddy/traefik/envoy) to reverse proxy to the server and set up TLS. ensure BASE_URL is set to the url that users will access the app from.

# env variables
```
DATABASE_URL="file:./dev.db" # point to database (SQLite is preferred)
BASE_URL="http://localhost:3000" # base URL
DISCORD_CLIENT_ID="" # create a discord application and fill in the client ID
DISCORD_CLIENT_SECRET="" # and client secret 
DISCORD_REDIRECT_URI="http://localhost:3000/auth/discord/callback" # this should be the same as the redirect URI in your discord application
DISCORD_ALLOWED_USER_IDS="" # comma separated list of discord user IDs that are allowed to log in (leave empty to allow no one)
DISCORD_ALLOWED_GUILD_IDS="" # comma separated list of discord guild IDs that are allowed to log in (leave empty to allow no guilds)
SESSION_SECRET="replace-with-at-least-32-random-characters" # secret for fastify secure session. (`openssl rand -base64 32` is a good way to generate this)
PORT="3000" # port to run the server on
```

# docker

docker is best effort only and not _strictly_ supported. 

build the image `docker build -t pastebin-app .`

run the container `docker run --rm -p 3000:3000 -e DATABASE_URL="file:./dev.db" -v "$(pwd)/data:/app" pastebin-app`

---
OR
---
use docker compose `docker compose up --build`



