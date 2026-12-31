import { readJson } from "@/lib/security/http";
import { isSameOriginRequest } from "@/lib/auth/http";
import { DatabaseConfigurationError } from "@/lib/db";
import { saveEnquiry, type SaveEnquiry } from "./repository";
import { enquirySubmissionSchema } from "./validation";

const maxRequestBytes = 16 * 1024;

function errorResponse(status: number, code: string, message: string) {
  return Response.json({ success: false, code, message }, { status });
}

export async function handleEnquiryPost(
  request: Request,
  persist: SaveEnquiry = saveEnquiry,
) {
  if (!isSameOriginRequest(request)) {
    return errorResponse(403, "INVALID_ORIGIN", "The request was rejected.");
  }
  const body = await readJson(request, maxRequestBytes);
  if (!body.ok) return body.response;

  const parsed = enquirySubmissionSchema.safeParse(body.data);
  if (!parsed.success) {
    return Response.json(
      {
        success: false,
        code: "INVALID_ENQUIRY",
        message: "Please check the enquiry fields and try again.",
        fields: parsed.error.flatten().fieldErrors,
      },
      { status: 422 },
    );
  }

  try {
    const created = await persist(parsed.data);
    return Response.json(
      {
        success: true,
        enquiry: {
          id: created.id,
          createdAt: created.createdAt.toISOString(),
        },
      },
      { status: 201 },
    );
  } catch (error) {
    if (!(error instanceof DatabaseConfigurationError)) {
      console.error(
        JSON.stringify({
          level: "error",
          service: "bitcode-enquiries",
          event: "create_failed",
        }),
      );
    }

    return errorResponse(
      503,
      "ENQUIRY_UNAVAILABLE",
      "The enquiry could not be saved right now. Please use email or WhatsApp.",
    );
  }
}
