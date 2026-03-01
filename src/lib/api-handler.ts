import { NextResponse } from "next/server";
import { AppError } from "@/lib/errors";
import { AuthError } from "@/lib/auth";

type ApiHandler = (
  req: Request,
  context?: { params: Record<string, string> }
) => Promise<NextResponse>;

/**
 * Wraps an API route handler with structured error handling.
 * Catches AppError and AuthError instances and returns proper HTTP responses.
 * Unknown errors are returned as 500 Internal Server Error.
 */
export function apiHandler(handler: ApiHandler): ApiHandler {
  return async (req: Request, context?: { params: Record<string, string> }) => {
    try {
      return await handler(req, context);
    } catch (error: unknown) {
      if (error instanceof AppError) {
        return NextResponse.json(
          {
            success: false,
            error: {
              code: error.code,
              message: error.message,
            },
          },
          { status: error.statusCode }
        );
      }

      if (error instanceof AuthError) {
        return NextResponse.json(
          {
            success: false,
            error: {
              code: "UNAUTHORIZED",
              message: error.message,
            },
          },
          { status: 401 }
        );
      }

      // Prisma known request error (e.g., unique constraint violation)
      if (
        error &&
        typeof error === "object" &&
        "code" in error &&
        (error as { code: string }).code === "P2002"
      ) {
        return NextResponse.json(
          {
            success: false,
            error: {
              code: "CONFLICT",
              message: "A record with that value already exists",
            },
          },
          { status: 409 }
        );
      }

      console.error("Unhandled API error:", error);

      return NextResponse.json(
        {
          success: false,
          error: {
            code: "INTERNAL_ERROR",
            message: "An unexpected error occurred",
          },
        },
        { status: 500 }
      );
    }
  };
}

/**
 * Create a structured success response.
 */
export function successResponse<T>(data: T, status = 200): NextResponse {
  return NextResponse.json({ success: true, data }, { status });
}
