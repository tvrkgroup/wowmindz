import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { checkAdminWrite } from "@/lib/admin-auth";
import { resetSiteConfigToDefault } from "@/lib/site-config";

export async function POST(request: Request) {
  const denied = await checkAdminWrite(request);
  if (denied) return denied;

  try {
    const config = await resetSiteConfigToDefault();
    revalidatePath("/", "layout");
    return NextResponse.json({ ok: true, config });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Rollback failed";
    return NextResponse.json({ ok: false, message }, { status: 500 });
  }
}
