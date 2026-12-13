import { isIP } from "node:net";
import type { InquiryItem } from "@/lib/inquiries-store";

const local = process.env.NODE_ENV === "development" && !process.env.VERCEL;
const contactHost = "www.wowmindz.com";

// Development uses Cloudflare's test pair only when neither key is configured.
function keys() {
  const siteKey = process.env.TURNSTILE_SITE_KEY?.trim();
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (local && !siteKey && !secret) {
    return { siteKey: "1x00000000000000000000AA", secret: "1x0000000000000000000000000000000AA", test: true };
  }
  if (!siteKey || !secret || /^[123]x0+/.test(siteKey) || /^[123]x0+/.test(secret)) return null;
  return { siteKey, secret, test: false };
}

export function inquirySiteKey() {
  return keys()?.siteKey ?? null;
}

export function isContactOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return false;
  if (local) {
    const host = request.headers.get("host");
    return Boolean(host && (origin === "http://" + host || origin === "https://" + host));
  }
  return request.headers.get("host") === contactHost && origin === "https://" + contactHost;
}

export async function verifyInquiry(request: Request, token: string) {
  const config = keys();
  if (!config) throw new Error("Turnstile unavailable");
  const ip = process.env.VERCEL === "1" ? request.headers.get("x-vercel-forwarded-for") : null;
  const body = new URLSearchParams({ secret: config.secret, response: token });
  if (ip && isIP(ip)) body.set("remoteip", ip);
  const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST", body, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(7000),
  });
  if (!response.ok) throw new Error("Turnstile unavailable");
  const result = await response.json();
  return result?.success === true && (config.test ||
    (result.hostname === contactHost && result.action === "inquiry"));
}

export function parseInquiry(body: unknown): Omit<InquiryItem, "id" | "createdAt"> | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const { type, name, phone, email = "", message, website = "" } = body as Record<string, unknown>;
  if (website !== "" || (type !== "inquiry" && type !== "feedback") ||
      typeof name !== "string" || !name.trim() || name.length > 80 || /[\r\n]/.test(name) ||
      typeof phone !== "string" || phone.length > 30 || !/^\+?[0-9() .-]+$/.test(phone.trim()) ||
      !/^\d{7,15}$/.test(phone.replace(/\D/g, "")) ||
      typeof email !== "string" || email.length > 120 ||
      (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) ||
      typeof message !== "string" || !message.trim() || message.length > 1200) return null;

  // Reject long, single-word runs of randomly alternating case, not normal prose or URLs.
  const text = message.trim();
  if (/^[A-Za-z]{16,}$/.test(text) && (text.match(/[a-z][A-Z]|[A-Z][a-z]/g)?.length ?? 0) >= 5) {
    return null;
  }
  return { type, name: name.trim(), phone: phone.trim(), email: email.trim(), message: text };
}
