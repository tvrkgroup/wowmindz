import type { Metadata } from "next";
import AdminDashboard from "@/components/admin/AdminDashboard";
import AdminLogin from "@/components/admin/AdminLogin";
import { googleAdminAccount, getAuthenticatedAdminUsername } from "@/lib/admin-auth";
import { getSiteConfig } from "@/lib/site-config";
import "./admin.css";

export const metadata: Metadata = {
  title: "Studio Admin | WowMindz",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const username = await getAuthenticatedAdminUsername();
  return (
    <div className="wm-admin">
      {username
        ? <AdminDashboard username={username} initialConfig={await getSiteConfig()} />
        : <AdminLogin configured={googleAdminAccount() !== null} />}
    </div>
  );
}
