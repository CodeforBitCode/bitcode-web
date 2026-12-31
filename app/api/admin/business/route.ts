import { authorizeApiRequest } from "@/lib/auth/api-authorization";
import { isSameOriginRequest } from "@/lib/auth/http";
import { privateResponse, readJson } from "@/lib/security/http";
import { commandSchema } from "@/lib/business/model";
import { save } from "@/lib/business/store";

export function POST(request: Request) {
  return privateResponse(async () => {
    const auth = await authorizeApiRequest(request, "business:manage");
    if (auth.kind !== "authorized" || !isSameOriginRequest(request))
      return Response.json(
        { success: false },
        { status: auth.kind === "unauthenticated" ? 401 : 403 },
      );
    const body = await readJson(request, 4_000_000);
    if (!body.ok) return body.response;
    const result = commandSchema.safeParse(body.data);
    if (!result.success)
      return Response.json(
        { success: false, message: result.error.issues[0].message },
        { status: 422 },
      );
    try {
      const inserted = await save(result.data);
      const total = "rows" in result.data ? result.data.rows.length : 1;
      if (!inserted && total === 1)
        return Response.json(
          {
            success: false,
            message:
              result.data.action === "receipt"
                ? "Check the payment reference and outstanding balance."
                : "Check for a duplicate, an invalid course date or a fee below the amount already paid.",
          },
          { status: 409 },
        );
      return Response.json({
        success: true,
        inserted,
        skipped: total - inserted,
      });
    } catch (error) {
      if (
        error instanceof Error &&
        "code" in error &&
        ["23505", "P0001"].includes(String(error.code))
      )
        return Response.json(
          {
            success: false,
            message: "This conflicts with an existing student or enrolment.",
          },
          { status: 409 },
        );
      throw error;
    }
  });
}
