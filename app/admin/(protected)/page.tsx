import { Workspace } from "@/components/business/Workspace";
import { requirePagePermission } from "@/lib/auth/session";
import { redirect } from "next/navigation";
export default async function Page() {
  if (!(await requirePagePermission("admin:access")).roles.includes("admin"))
    redirect("/admin/enquiries");
  return <Workspace view="overview" />;
}
