# Jogo do Henry & Davi

The admin hub links to `/admin/jogo/`. The game itself stays in the private repository `PedroMauri/henry-davi-game` (build `824f66c` or later). None of its files are committed here.

Admin login is unchanged: the same password form on `/admin` still unlocks the hub with `sessionStorage`. After a correct password, the browser also asks `/api/admin-session` for an HttpOnly cookie scoped to `/admin/jogo`. If that request fails, the hub still unlocks.

Middleware then proxies `/admin/jogo/` to a separate static deployment. Requests without a valid cookie get a login wall and no game bytes. Responses are `private, no-store` and `noindex`. Maintenance mode is unchanged for public URLs.

## Connect the game host

This repository cannot create the game's Vercel project. Do these steps once:

1. In the Vercel team `pedro-mauri-6956s-projects`, import the private GitHub repo `PedroMauri/henry-davi-game`. Framework: Vite. Leave `VITE_BASE` unset so the build keeps the relative base `./`. Deploy `main`.
2. Turn on Deployment Protection (Vercel Authentication) for that project so its `*.vercel.app` URL is not public.
3. Create a Protection Bypass for Automation secret on that project.
4. On the `pedro-portfolio` project, Production environment, set:
   - `GAME_ORIGIN` = `https://<game-project>.vercel.app` (origin only, no path)
   - `GAME_PROTECTION_BYPASS` = the bypass secret
   - `ADMIN_SESSION_SECRET` = a random string of at least 16 characters (`openssl rand -base64 32`)
5. Redeploy `pedro-portfolio`. Middleware reads those variables at runtime, and a new deployment is what picks them up.
6. Leave `VITE_ADMIN_PASSWORD` as it already is. The game cookie uses that same password.

Until those variables are set, `/admin/jogo/` shows a short "not connected" page. It does not contain the game.

## Check

- Logged out, `https://pedromauri.com/admin/jogo/` shows the login wall, not the game.
- After Admin login, **Jogo do Henry & Davi** opens the game.
- `https://pedromauri.com/` still shows **Site temporarily unavailable**.
- `https://pedromauri.com/admin` still shows the password form.
