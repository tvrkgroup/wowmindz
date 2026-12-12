import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const production = process.env.NODE_ENV === "production";
const COOKIE_NAME = production ? "__Host-wm_admin" : "wm_admin";
const CHALLENGE_COOKIE = production ? "__Host-wm_google" : "wm_google";
const CHALLENGE_SECONDS = 600;
const SESSION_AGE_SECONDS = 2 * 60 * 60;
const cookieOptions = {
  httpOnly: true,
  sameSite: "strict",
  secure: production,
  path: "/",
} as const;

function credentials() {
  const email = process.env.ADMIN_GOOGLE_EMAIL?.trim().toLowerCase();
  const clientId = process.env.ADMIN_GOOGLE_CLIENT_ID?.trim();
  const secret = process.env.ADMIN_SESSION_SECRET?.trim();

  if (!email || !/^[a-z0-9.]+@gmail\.com$/.test(email) ||
      !clientId || !/^\d+-[a-z0-9-]+\.apps\.googleusercontent\.com$/.test(clientId) ||
      !secret || secret.length < 32 || secret === "replace-with-a-long-random-secret" ||
      secret === clientId || secret === email) return null;
  return { email, clientId, secret };
}

export function googleAdminAccount() {
  const config = credentials();
  return config ? { clientId: config.clientId, email: config.email } : null;
}

function mac(key: string, value: string) {
  return createHmac("sha256", key).update(value).digest("base64url");
}

function equalMac(a: string, b: string) {
  const encoder = new TextEncoder();
  return timingSafeEqual(encoder.encode(a), encoder.encode(b));
}

type Credentials = NonNullable<ReturnType<typeof credentials>>;

// Rotating the owner, OAuth client or secret invalidates outstanding sessions.
function signature(config: Credentials, payload: string) {
  const key = mac(config.secret, JSON.stringify(["wm-google-v1", config.clientId, config.email]));
  return mac(key, payload);
}

// Google receives only a digest, never the browser's HttpOnly challenge cookie.
export async function beginGoogleLogin() {
  const config = credentials();
  if (!config) return null;
  const challenge = Date.now() + "." + randomBytes(24).toString("base64url");
  const jar = await cookies();
  jar.set(CHALLENGE_COOKIE, challenge, { ...cookieOptions, maxAge: CHALLENGE_SECONDS });
  return { clientId: config.clientId, nonce: signature(config, "google:" + challenge) };
}

export async function googleLoginNonce() {
  const config = credentials();
  const challenge = (await cookies()).get(CHALLENGE_COOKIE)?.value;
  if (!config || !challenge || !/^\d{13}\.[\w-]{32}$/.test(challenge)) return null;
  const age = Date.now() - Number(challenge.split(".")[0]);
  if (age < 0 || age >= CHALLENGE_SECONDS * 1000) return null;
  return signature(config, "google:" + challenge);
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
  // This label also appears in public media metadata. Never expose the owner's email.
  return age >= 0 && age < SESSION_AGE_SECONDS * 1000 ? "WowMindz" : null;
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
  if (production || process.env.VERCEL) {
    return host === "www.wowmindz.com" && request.headers.get("origin") === "https://www.wowmindz.com";
  }
  const protocol = new URL(request.url).protocol;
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
