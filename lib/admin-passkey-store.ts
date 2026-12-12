import { createHmac } from "node:crypto";

export type PasskeyState = {
  credential?: { id: string; publicKey: string; counter: number };
  pending?: { challenge: string; binding: string; expires: number };
};

type Snapshot = { state: PasskeyState; etag: string };

// Isolate the single admin from public site config, preview deployments and site resets.
// The local server has no remote storage requirement and never uses production passkeys.
const local = globalThis as typeof globalThis & { __wmLocalPasskey?: Snapshot };

function location() {
  if (!process.env.VERCEL && process.env.NODE_ENV !== "production") return null;
  const base = process.env.FIREBASE_DB_URL?.trim();
  const secret = process.env.FIREBASE_DB_SECRET?.trim();
  const key = process.env.ADMIN_SESSION_SECRET?.trim();
  if (!key || !base || !secret) throw new Error("Passkey store is unavailable");
  const url = new URL(base);
  if (url.protocol !== "https:" || !/\.(firebaseio\.com|firebasedatabase\.app)$/.test(url.hostname)) {
    throw new Error("Invalid storage configuration");
  }
  const sign = (value: string) => createHmac("sha256", key).update(value).digest("base64url");
  url.pathname = "/wmAdmin/" + sign("wowmindz-passkey-v1") + ".json";
  url.searchParams.set("auth", secret);
  return { url, sign };
}

export async function readPasskey(): Promise<Snapshot> {
  const store = location();
  if (!store) return local.__wmLocalPasskey ?? { etag: "0", state: {} };
  const res = await fetch(store.url, {
    headers: { "X-Firebase-ETag": "true" }, redirect: "error", cache: "no-store", signal: AbortSignal.timeout(6000),
  });
  const etag = res.headers.get("etag");
  if (!res.ok || !etag) throw new Error("Cannot read passkey state");
  const record = await res.json();
  if (record === null) return { etag, state: {} };
  if (typeof record.data !== "string" || store.sign("record:" + record.data) !== record.signature) {
    throw new Error("Invalid passkey state");
  }
  return { etag, state: JSON.parse(record.data) };
}

// Compare-and-swap also rejects concurrent registration and verification replays.
export async function savePasskey(etag: string, state: PasskeyState) {
  const store = location();
  if (!store) {
    if ((local.__wmLocalPasskey?.etag ?? "0") !== etag) return false;
    local.__wmLocalPasskey = { etag: String(Number(etag) + 1), state };
    return true;
  }
  const data = JSON.stringify(state);
  const res = await fetch(store.url, {
    method: "PUT", headers: { "Content-Type": "application/json", "if-match": etag },
    body: JSON.stringify({ data, signature: store.sign("record:" + data) }),
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(6000),
  });
  if (res.status === 412) return false;
  if (!res.ok) throw new Error("Cannot save passkey state");
  return true;
}
