import { promises as fs } from "fs";
import path from "path";
import {
  formatStorageDiagnosisError,
  hasFirebaseCredentials,
  hasKvCredentials,
  resolveFirebaseCredentials,
} from "@/lib/runtime-storage";

export interface InquiryItem {
  id: string;
  type: "feedback" | "inquiry";
  name: string;
  phone: string;
  email: string;
  message: string;
  createdAt: string;
}

const IS_VERCEL = process.env.VERCEL === "1";
const DATA_DIR = path.join(process.cwd(), "data");
const INQUIRIES_PATH = path.join(DATA_DIR, "inquiries.json");
const KV_KEY = "site-inquiries";
const FIREBASE_KEY = "inquiries";

function normalizeInquiry(input: Partial<InquiryItem>, index: number): InquiryItem {
  return {
    id: input.id?.toString().trim() || `inquiry-${Date.now()}-${index}`,
    type: input.type === "feedback" ? "feedback" : "inquiry",
    name: (input.name ?? "").toString().trim().slice(0, 80),
    phone: (input.phone ?? "").toString().trim().slice(0, 30),
    email: (input.email ?? "").toString().trim().slice(0, 120),
    message: (input.message ?? "").toString().trim().slice(0, 1200),
    createdAt: (input.createdAt ?? new Date().toISOString()).toString().trim().slice(0, 60),
  };
}

function hasKvConfig() {
  return hasKvCredentials();
}

function hasFirebaseConfig() {
  return hasFirebaseCredentials();
}

async function kvFetch(pathname: string) {
  const baseUrl = process.env.KV_REST_API_URL as string;
  const token = process.env.KV_REST_API_TOKEN as string;
  const response = await fetch(`${baseUrl}${pathname}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`KV request failed: ${response.status}`);
  return response.json();
}

async function readInquiriesLocal(): Promise<InquiryItem[]> {
  try {
    const raw = await fs.readFile(INQUIRIES_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<InquiryItem>[];
    return Array.isArray(parsed) ? parsed.map(normalizeInquiry) : [];
  } catch {
    return [];
  }
}

async function writeInquiriesLocal(next: InquiryItem[]) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(INQUIRIES_PATH, JSON.stringify(next, null, 2), "utf8");
}

async function readInquiriesFromKv(): Promise<InquiryItem[]> {
  if (!hasKvConfig()) return [];
  try {
    const result = (await kvFetch(`/get/${encodeURIComponent(KV_KEY)}`)) as { result?: string };
    if (!result?.result) return [];
    const parsed = JSON.parse(result.result) as Partial<InquiryItem>[];
    return Array.isArray(parsed) ? parsed.map(normalizeInquiry) : [];
  } catch {
    return [];
  }
}

async function writeInquiriesToKv(next: InquiryItem[]) {
  if (!hasKvConfig()) return;
  const payload = encodeURIComponent(JSON.stringify(next));
  await kvFetch(`/set/${encodeURIComponent(KV_KEY)}/${payload}`);
}

function firebaseUrl() {
  const { base, secret } = resolveFirebaseCredentials();
  const url = new URL(`${base.replace(/\/$/, "")}/${FIREBASE_KEY}.json`);
  url.searchParams.set("auth", secret);
  return url.toString();
}

async function readInquiriesFromFirebase() {
  const response = await fetch(firebaseUrl(), {
    headers: { "X-Firebase-ETag": "true" },
    cache: "no-store",
    redirect: "error",
  });
  if (!response.ok) throw new Error(`Firebase read failed: ${response.status}`);
  const payload = (await response.json()) as Partial<InquiryItem>[] | null;
  if (payload !== null && !Array.isArray(payload)) throw new Error("Unexpected inbox format");
  return { items: (payload ?? []).map(normalizeInquiry), etag: response.headers.get("etag") };
}

async function writeInquiriesToFirebase(next: InquiryItem[], etag: string) {
  const response = await fetch(firebaseUrl(), {
    method: "PUT",
    headers: { "Content-Type": "application/json", "If-Match": etag },
    redirect: "error",
    body: JSON.stringify(next),
  });
  if (response.status === 412) return false;
  if (!response.ok) throw new Error(`Firebase write failed: ${response.status}`);
  return true;
}

export function getInquiryStorageMode(): "firebase" | "kv" | "file" | "unconfigured" {
  if (hasFirebaseConfig()) return "firebase";
  if (hasKvConfig()) return "kv";
  if (IS_VERCEL) return "unconfigured";
  return "file";
}

export async function listInquiries(): Promise<InquiryItem[]> {
  const mode = getInquiryStorageMode();
  if (mode === "firebase") return (await readInquiriesFromFirebase()).items;
  if (mode === "kv") return readInquiriesFromKv();
  if (mode === "file") return readInquiriesLocal();
  return [];
}

const phoneKey = (phone: string) => phone.replace(/\D/g, "").replace(/^(?:0091|91|0)(?=\d{10}$)/, "");
const messageKey = (message: string) => message.replace(/\s+/g, " ").trim().toLowerCase();

// Reuse the existing inbox as a rolling window without retaining visitor IPs.
function retrySeconds(items: InquiryItem[], item: InquiryItem) {
  const now = Date.now();
  const phone = phoneKey(item.phone);
  const message = messageKey(item.message);
  const recent = items.filter(entry =>
    Date.parse(entry.createdAt) + 900_000 > now && phoneKey(entry.phone) === phone
  ).sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const duplicate = recent.find(entry => messageKey(entry.message) === message);
  const blockedBy = [duplicate, recent[2]].filter(Boolean) as InquiryItem[];
  return Math.max(0, ...blockedBy.map(entry => Math.ceil((Date.parse(entry.createdAt) + 900_000 - now) / 1000)));
}

export async function addInquiry(item: InquiryItem): Promise<number> {
  const mode = getInquiryStorageMode();
  if (mode === "unconfigured") {
    throw new Error(formatStorageDiagnosisError("Inquiry storage is not configured."));
  }

  if (mode === "firebase") {
    // If another request won the write, recheck the limits against its new snapshot.
    for (let attempt = 0; attempt < 4; attempt++) {
      const { items, etag } = await readInquiriesFromFirebase();
      if (!etag) throw new Error("Missing Firebase ETag");
      const retry = retrySeconds(items, item);
      if (retry) return retry;
      if (await writeInquiriesToFirebase([item, ...items], etag)) return 0;
    }
    throw new Error("Inbox is busy");
  }

  const existing = await listInquiries();
  const retry = retrySeconds(existing, item);
  if (retry) return retry;
  if (mode === "kv") await writeInquiriesToKv([item, ...existing]);
  else await writeInquiriesLocal([item, ...existing]);
  return 0;
}
