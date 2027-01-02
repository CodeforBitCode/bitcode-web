import type { ReactNode } from "react";
import Link from "next/link";
import { LogoutButton } from "@/components/admin/LogoutButton";
import { requirePagePermission } from "@/lib/auth/session";

export const metadata = {
  title: "Business dashboard",
  robots: { index: false, follow: false },
};

export default async function AdminProtectedLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await requirePagePermission("admin:access");

  return (
    <section className="admin-shell">
      <header className="admin-shell-header">
        <div>
          <Link href="/admin">BitCode Admin</Link>
          <span>{session.displayName}</span>
        </div>
        <Link className="account-settings" href="/admin/settings">Account settings</Link>
        <LogoutButton />
      </header>
      {children}
    </section>
  );
}
