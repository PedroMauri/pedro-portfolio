import assert from "node:assert/strict";
import {
  createSessionValue,
  expectedAdminPassword,
  gameUpstreamUrl,
  handleAdminJogoRequest,
  isAdminJogoRequest,
  jogoUpstreamPath,
  passwordsMatch,
  sessionValueIsValid,
} from "../src/lib/adminJogoGate.mjs";

const secret = "test-session-secret-0123456789";
const now = 1_700_000_000;

assert.equal(isAdminJogoRequest("/admin/jogo"), true);
assert.equal(isAdminJogoRequest("/admin/jogo/"), true);
assert.equal(isAdminJogoRequest("/admin/jogo/assets/index.js"), true);
assert.equal(isAdminJogoRequest("/api/admin-session"), true);
assert.equal(isAdminJogoRequest("/admin"), false);
assert.equal(isAdminJogoRequest("/admin/private-portfolio"), false);
assert.equal(isAdminJogoRequest("/admin/jogo-extra"), false);
assert.equal(jogoUpstreamPath("/admin/jogo/../private-portfolio"), null);
assert.equal(jogoUpstreamPath("/admin/jogo/%2e%2e/about"), null);
assert.equal(jogoUpstreamPath("/admin/jogo/assets/app.js"), "/assets/app.js");

assert.equal(passwordsMatch("pedrodm123", expectedAdminPassword({})), true);
assert.equal(passwordsMatch("nope", expectedAdminPassword({})), false);
assert.equal(expectedAdminPassword({ VITE_ADMIN_PASSWORD: " other " }), "other");

const value = await createSessionValue(secret, now);
assert.equal(await sessionValueIsValid(value, secret, now + 10), true);
assert.equal(await sessionValueIsValid(value, secret, now + 60 * 60 * 13), false);
assert.equal(await sessionValueIsValid(`${value}x`, secret, now + 10), false);
assert.equal(await sessionValueIsValid(value, "another-secret-0123456789", now + 10), false);

const upstream = gameUpstreamUrl(
  "https://pedromauri.com/admin/jogo/assets/app.js?v=1",
  new URL("https://game.example"),
);
assert.equal(upstream?.href, "https://game.example/assets/app.js?v=1");
assert.equal(
  gameUpstreamUrl("https://pedromauri.com/admin/jogo/../../etc/passwd", new URL("https://game.example")),
  null,
);

let fetched = 0;
const env = {
  ADMIN_SESSION_SECRET: secret,
  GAME_ORIGIN: "https://game.example",
  VITE_ADMIN_PASSWORD: "secret-pass",
};
const locked = await handleAdminJogoRequest(
  new Request("https://pedromauri.com/admin/jogo/assets/hero.png"),
  env,
  async () => {
    fetched += 1;
    return new Response("art");
  },
);
assert.equal(locked.status, 401);
assert.equal(fetched, 0);
assert.match(await locked.text(), /Admin login required/);
assert.equal(locked.headers.get("cache-control"), "private, no-store");
assert.equal(locked.headers.get("x-robots-tag"), "noindex, nofollow");

const cookie = (await createSessionValue(secret, Math.floor(Date.now() / 1000))).toString();
const opened = await handleAdminJogoRequest(
  new Request("https://pedromauri.com/admin/jogo/assets/hero.png", {
    headers: { cookie: `admin_jogo=${cookie}` },
  }),
  env,
  async (input) => {
    fetched += 1;
    assert.equal(String(input), "https://game.example/assets/hero.png");
    return new Response("private-bytes", {
      status: 200,
      headers: { "content-type": "image/png", "set-cookie": "nope=1" },
    });
  },
);
assert.equal(opened.status, 200);
assert.equal(await opened.text(), "private-bytes");
assert.equal(opened.headers.get("cache-control"), "private, no-store");
assert.equal(opened.headers.get("set-cookie"), null);
assert.equal(fetched, 1);

const wrong = await handleAdminJogoRequest(
  new Request("https://pedromauri.com/api/admin-session", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ password: "nope" }),
  }),
  env,
);
assert.equal(wrong.status, 401);

const minted = await handleAdminJogoRequest(
  new Request("https://pedromauri.com/api/admin-session", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ password: "secret-pass" }),
  }),
  env,
);
assert.equal(minted.status, 200);
assert.match(minted.headers.get("set-cookie") ?? "", /HttpOnly/);
assert.match(minted.headers.get("set-cookie") ?? "", /Path=\/admin\/jogo/);

const unconfiguredBody = await (
  await handleAdminJogoRequest(new Request("https://pedromauri.com/admin/jogo/"), {})
).text();
assert.match(unconfiguredBody, /not configured/i);
assert.doesNotMatch(unconfiguredBody, /private-bytes/);

console.log("admin jogo gate ok");
