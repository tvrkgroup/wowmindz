import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const production = process.env.NODE_ENV === "production";
const COOKIE_NAME = production ? "__Host-wm_admin" : "wm_admin";
export const CHALLENGE_COOKIE = production ? "__Host-wm_challenge" : "wm_challenge";
export const CHALLENGE_SECONDS = 120;
const SESSION_AGE_SECONDS = 2 * 60 * 60;
const cookieOptions = {
  httpOnly: true,
  sameSite: "strict",
  secure: production,
  path: "/",
} as const;

function credentials() {
  const username = process.env.ADMIN_USERNAME?.trim();
  const password = process.env.ADMIN_PASSWORD;
  const secret = process.env.ADMIN_SESSION_SECRET?.trim();

  const invalid = !username || username.length > 128 ? "ADMIN_USERNAME"
    : !password || Array.from(password.trim()).length < 15 || password.length > 512 ||
      password.trim().toLowerCase() === username.toLowerCase() ? "ADMIN_PASSWORD"
    : !secret || secret.length < 32 || secret === "replace-with-a-long-random-secret" ||
      secret === password.trim() ? "ADMIN_SESSION_SECRET" : null;
  if (invalid || !username || !password || !secret) {
    if (process.env.VERCEL_ENV === "production") {
      console.error("[admin] Missing or invalid production setting:", invalid);
    }
    return null;
  }
  return { username, password, secret };
}

export function adminLoginConfigured() {
  return credentials() !== null;
}

function mac(key: string, value: string) {
  return createHmac("sha256", key).update(value).digest("base64url");
}

function equalMac(a: string, b: string) {
  const encoder = new TextEncoder();
  return timingSafeEqual(encoder.encode(a), encoder.encode(b));
}

type Credentials = NonNullable<ReturnType<typeof credentials>>;

// A credential rotation invalidates outstanding sessions without putting credentials in the cookie.
function signature(config: Credentials, payload: string) {
  const key = mac(config.secret, JSON.stringify(["wm-admin-v3", config.username, config.password]));
  return mac(key, payload);
}

export function checkAdminPassword(username: string, password: string) {
  const config = credentials();
  if (!config) return null;
  const account = (name: string, pass: string) =>
    mac(config.secret, JSON.stringify([name.trim().toLowerCase(), pass]));
  return equalMac(account(username, password), account(config.username, config.password)) ? config.username : null;
}

export function challengeBinding(nonce: string) {
  const config = credentials();
  if (!config) throw new Error("Sign-in unavailable");
  return signature(config, "challenge:" + nonce);
}

export async function setChallengeCookie(nonce: string) {
  const jar = await cookies();
  jar.set(CHALLENGE_COOKIE, nonce, { ...cookieOptions, maxAge: CHALLENGE_SECONDS });
}

export async function issueVerifiedSession() {
  const config = credentials();
  if (!config) throw new Error("Sign-in unavailable");
  const payload = Date.now() + "." + randomBytes(24).toString("base64url");
  const token = payload + "." + signature(config, payload);
  const jar = await cookies();
  jar.set(CHALLENGE_COOKIE, "", { ...cookieOptions, maxAge: 0 });
  jar.set(COOKIE_NAME, token, { ...cookieOptions, maxAge: SESSION_AGE_SECONDS });
}

export function verifySessionToken(token: string | undefined) {
  const config = credentials();
  if (!config || !token || !/^\d{13}\.[\w-]{32}\.[\w-]{43}$/.test(token)) return null;
  const [issuedAt, nonce, supplied] = token.split(".");
  const expected = signature(config, issuedAt + "." + nonce);
  if (!equalMac(supplied, expected)) return null;
  const age = Date.now() - Number(issuedAt);
  return age >= 0 && age < SESSION_AGE_SECONDS * 1000 ? config.username : null;
}

export async function getAuthenticatedAdminUsername() {
  const jar = await cookies();
  return verifySessionToken(jar.get(COOKIE_NAME)?.value);
}

export async function isAdminAuthenticated() {
  return (await getAuthenticatedAdminUsername()) !== null;
}

export async function clearAdminSessionCookie() {
  const jar = await cookies();
  jar.set(CHALLENGE_COOKIE, "", { ...cookieOptions, maxAge: 0 });
  jar.set(COOKIE_NAME, "", { ...cookieOptions, maxAge: 0 });
  jar.set("sb_admin_session", "", { ...cookieOptions, maxAge: 0 });
}

// Check the actual request host, not a client-supplied forwarding chain.
// Browsers send Origin on same-origin fetch POST/PUT/DELETE requests.
export function isAdminOrigin(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return false;
  const host = request.headers.get("host");
  const protocol = production ? "https:" : new URL(request.url).protocol;
  return !!host && request.headers.get("origin") === protocol + "//" + host;
}

export async function checkAdminWrite(request: Request) {
  if (!isAdminOrigin(request)) {
    return NextResponse.json({ ok: false, message: "Invalid request origin" }, { status: 403 });
  }
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ ok: false, message: "Unauthorized" }, { status: 401 });
  }
  return null;
}
