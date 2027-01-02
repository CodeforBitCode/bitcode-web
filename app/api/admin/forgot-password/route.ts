import { passwordPost } from "@/lib/auth/password-handler";

export const runtime = "nodejs";

export function POST(request: Request) {
  return passwordPost(request, "forgot");
}
