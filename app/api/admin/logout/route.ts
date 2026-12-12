import { NextResponse } from "next/server";
import { clearAdminSessionCookie, isAdminOrigin } from "@/lib/admin-auth";

export async function POST(request: Request) {
  if (!isAdminOrigin(request)) {
    return NextResponse.json({ ok: false, message: "Invalid request origin" }, { status: 403 });
  }
  await clearAdminSessionCookie();
  return NextResponse.json({ ok: true });
}
