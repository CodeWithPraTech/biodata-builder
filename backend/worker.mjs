import { isIP } from "node:net";

const stateCookie = "__Host-biodata-flow";
const sessionCookie = "__Host-biodata-session";
const flowSeconds = 600;
const sessionSeconds = 8 * 3600;
const retentionSeconds = 30 * 86400;
const security = {
  "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob:; form-action 'self' https://accounts.google.com; frame-ancestors 'none'; base-uri 'none'",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Strict-Transport-Security": "max-age=31536000",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Cache-Control": "no-store",
};

function base64url(bytes) {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
const random = () => base64url(crypto.getRandomValues(new Uint8Array(32)));
const digest = async value => base64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))));
const timestamp = () => Math.floor(Date.now() / 1000);

function cookie(request, name) {
  const value = request.headers.get("Cookie")?.split(";").map(part => part.trim())
    .find(part => part.startsWith(name + "="))?.slice(name.length + 1);
  return /^[A-Za-z0-9_-]{43}$/.test(value ?? "") ? value : null;
}

const setCookie = (name, value, age) => `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;

function redirect(location, cookies = [], status = 303) {
  const headers = new Headers({ ...security, Location: location });
  cookies.forEach(value => headers.append("Set-Cookie", value));
  return new Response(null, { status, headers });
}

function signInPage(message = "", code = 200, ready = true) {
  return new Response(`<!doctype html><html lang="en"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Sign in · Marriage Biodata Builder</title><link rel="stylesheet" href="/styles.css">
    <dialog class="sign-in" open aria-labelledby="sign-in-title">
    <h1 id="sign-in-title">Sign in to build your biodata</h1>
    <p>For security, we record your verified Google email, IP address, and sign-in time for 30 days.</p>
    ${ready ? '<form action="/auth/start" method="post"><button class="primary" type="submit">Sign in with Google</button></form>' : '<button class="primary" disabled>Sign in with Google</button>'}
    ${message ? `<p class="sign-in-status" role="status">${message}</p>` : ""}
    </dialog></html>`, { status: code, headers: { ...security, "Content-Type": "text/html; charset=utf-8" } });
}

async function serveAsset(request, env) {
  const response = await env.ASSETS.fetch(request);
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(security)) headers.set(name, value);
  return new Response(response.body, { status: response.status, headers });
}

async function isSignedIn(request, env) {
  const session = cookie(request, sessionCookie);
  if (!session) return false;
  return Boolean(await env.DB.prepare("SELECT 1 FROM sessions WHERE token_hash = ? AND expires_at > ?")
    .bind(await digest(session), timestamp()).first());
}

async function startOAuth(env, origin) {
  const state = random();
  const verifier = random();
  await env.DB.prepare("INSERT INTO oauth_flows (state_hash, verifier, expires_at) VALUES (?, ?, ?)")
    .bind(await digest(state), verifier, timestamp() + flowSeconds).run();
  const target = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  target.search = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: origin + "/auth/google/callback",
    response_type: "code",
    scope: "openid email",
    state,
    code_challenge: await digest(verifier),
    code_challenge_method: "S256",
  });
  return redirect(target.href, [setCookie(stateCookie, state, flowSeconds)]);
}

async function finishOAuth(request, url, env) {
  const fail = () => redirect("/?signin=failed", [setCookie(stateCookie, "", 0)]);
  const state = cookie(request, stateCookie);
  const code = url.searchParams.get("code");
  if (!state || state !== url.searchParams.get("state") || !code || code.length > 2048) return fail();
  const flow = await env.DB.prepare("DELETE FROM oauth_flows WHERE state_hash = ? AND expires_at > ? RETURNING verifier")
    .bind(await digest(state), timestamp()).first();
  if (!flow) return fail();
  const ip = request.headers.get("CF-Connecting-IP");
  if (!ip || !isIP(ip)) return fail();

  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    redirect: "error",
    body: new URLSearchParams({
      code, code_verifier: flow.verifier, grant_type: "authorization_code",
      redirect_uri: url.origin + "/auth/google/callback",
      client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET,
    }),
  });
  if (!tokenResponse.ok) return fail();
  const { access_token: accessToken } = await tokenResponse.json();
  if (typeof accessToken !== "string" || !accessToken) return fail();
  // Accept identity only from Google's UserInfo endpoint over HTTPS, using
  // the token obtained directly in this server-side authorization exchange.
  const identityResponse = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: "Bearer " + accessToken },
    redirect: "error",
  });
  if (!identityResponse.ok) return fail();
  const identity = await identityResponse.json();
  if (identity.email_verified !== true || typeof identity.email !== "string" ||
      identity.email.length > 254 || !identity.email.includes("@")) return fail();

  const session = random();
  const now = timestamp();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO access_log (email, ip_address, signed_in_at) VALUES (?, ?, ?)")
      .bind(identity.email, ip, now),
    env.DB.prepare("INSERT INTO sessions (token_hash, expires_at) VALUES (?, ?)")
      .bind(await digest(session), now + sessionSeconds),
  ]);
  return redirect("/editor/", [setCookie(stateCookie, "", 0), setCookie(sessionCookie, session, sessionSeconds)]);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    if (path === "/styles.css" && request.method === "GET") return serveAsset(request, env);
    if (url.protocol !== "https:" || url.origin !== env.EDITOR_ORIGIN ||
        !env.DB || !env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
      return signInPage("Google sign-in is currently unavailable.", 503, false);
    }
    if (request.method === "POST" && request.headers.get("Origin") !== url.origin) {
      return new Response("Forbidden", { status: 403, headers: security });
    }
    try {
      if (request.method === "GET") {
        if (path === "/") {
          if (await isSignedIn(request, env)) return redirect("/editor/");
          return signInPage(url.searchParams.has("signin") ? "Sign-in could not be completed. Please try again." : "");
        }
        if (path === "/auth/continue") {
          if (await isSignedIn(request, env)) return redirect("/editor/");
          const referer = request.headers.get("Referer");
          if (!referer || URL.parse(referer)?.origin !== env.PAGES_ORIGIN) return redirect("/");
          return await startOAuth(env, url.origin);
        }
        if (path === "/auth/google/callback") return await finishOAuth(request, url, env);
        if (["/editor", "/editor/", "/editor/index.html", "/editor/app.js"].includes(path)) {
          if (!(await isSignedIn(request, env))) return redirect("/");
          if (path === "/editor") return redirect("/editor/");
          return await serveAsset(request, env);
        }
      }
      if (request.method === "POST" && path === "/auth/start") {
        if (await isSignedIn(request, env)) return redirect("/editor/");
        return await startOAuth(env, url.origin);
      }
      if (request.method === "POST" && path === "/auth/logout") {
        const session = cookie(request, sessionCookie);
        if (session) await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await digest(session)).run();
        return redirect("/", [setCookie(sessionCookie, "", 0)]);
      }
      return new Response("Not found", { status: 404, headers: security });
    } catch {
      // Do not log request bodies, OAuth tokens, emails, or IP addresses.
      return signInPage("The sign-in service is temporarily unavailable.", 503, false);
    }
  },

  async scheduled(_event, env) {
    const now = timestamp();
    await env.DB.batch([
      env.DB.prepare("DELETE FROM access_log WHERE signed_in_at <= ?").bind(now - retentionSeconds),
      env.DB.prepare("DELETE FROM sessions WHERE expires_at <= ?").bind(now),
      env.DB.prepare("DELETE FROM oauth_flows WHERE expires_at <= ?").bind(now),
    ]);
  },
};
