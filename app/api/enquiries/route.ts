import { limitedResponse } from "@/lib/rate-limit";
import { handleEnquiryPost } from "@/lib/enquiries/handler";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return limitedResponse(request, "enquiry", () => handleEnquiryPost(request));
}
