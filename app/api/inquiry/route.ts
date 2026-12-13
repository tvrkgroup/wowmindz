import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { addInquiry } from "@/lib/inquiries-store";
import { sendInquiryNotification } from "@/lib/inquiry-mailer";
import { isContactOrigin, parseInquiry, verifyInquiry } from "@/lib/inquiry-protection";

function reject(status: number, message: string, retryAfter?: number) {
  return NextResponse.json({ ok: false, message }, {
    status,
    headers: retryAfter ? { "Retry-After": String(retryAfter) } : undefined,
  });
}

export async function POST(request: Request) {
  if (!isContactOrigin(request)) return reject(403, "Please use the WowMindz contact page.");
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
    return reject(415, "Expected JSON.");
  }
  const maxBytes = 16 * 1024;
  if (Number(request.headers.get("content-length")) > maxBytes) return reject(413, "Message too large.");
  let body;
  try {
    const raw = await request.text();
    if (Buffer.byteLength(raw) > maxBytes) return reject(413, "Message too large.");
    body = JSON.parse(raw);
  } catch {
    return reject(400, "Invalid message format.");
  }
  const fields = parseInquiry(body);
  if (!fields) return reject(400, "Check your contact details and enter a short description of your request.");

  const token = body.turnstileToken;
  try {
    if (typeof token !== "string" || !token.trim() || token.length > 2048 || !await verifyInquiry(request, token)) {
      return reject(403, "Verification expired or failed. Please verify again.");
    }
  } catch {
    return reject(503, "Verification is temporarily unavailable. Please try again shortly.");
  }

  const item = { ...fields, id: "inquiry-" + randomUUID(), createdAt: new Date().toISOString() };
  try {
    const retry = await addInquiry(item);
    if (retry) return reject(429, "Please wait before sending another message.", retry);
  } catch {
    console.error("[inquiry] Unable to save verified message");
    return reject(503, "We couldn't save your message. Please try again shortly.");
  }

  // Delivery failure must not prompt the visitor to submit an already saved inquiry again.
  const mail = await sendInquiryNotification(item).catch(() => ({ sent: false }));
  if (!mail.sent) console.warn("[inquiry] Message saved, notification not sent");
  return NextResponse.json({ ok: true });
}
