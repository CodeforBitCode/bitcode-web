import { requirePagePermission } from "@/lib/auth/session";
import { snapshot } from "@/lib/business/store";
import { Dashboard, type View } from "./Dashboard";
export async function Workspace({ view }: { view: View }) {
  await requirePagePermission("business:manage");
  return <Dashboard view={view} data={await snapshot()} />;
}
