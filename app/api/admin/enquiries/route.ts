import { privateResponse } from "@/lib/security/http";
import { handleAdminEnquiryList } from "@/lib/enquiries/admin-handler";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return privateResponse(async () => handleAdminEnquiryList(request));
}
