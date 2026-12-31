import { env } from "../config/env.js";

function extractStackFrames(stack) {
  if (typeof stack !== "string") return [];
  // Omit the first line ("ErrorName: message") so stack logs never include error messages/PII.
  return stack
    .split(/\r?\n/)
    .slice(1)
    .map((line) => line.trim())
    .filter((line) => line.startsWith("at "));
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  const isJsonSyntaxError =
    err instanceof SyntaxError && err.status === 400 && "body" in err;
  const isPrismaOrDbError =
    typeof err?.name === "string" && err.name.startsWith("Prisma");
  const statusCode = isJsonSyntaxError
    ? 400
    : isPrismaOrDbError
      ? 500
      : err.statusCode || err.status || 500;
  const logCode = isJsonSyntaxError
    ? "BAD_JSON"
    : err.code || "INTERNAL_SERVER_ERROR";
  const isProd = env.NODE_ENV === "production";

  if (isProd) {
    const routePattern = req.route?.path
      ? `${req.baseUrl || ""}${req.route.path}`
      : req.baseUrl || req.path;
    console.error(
      JSON.stringify({
        name: err?.name || "Error",
        code: logCode,
        status: statusCode,
        method: req.method,
        route: routePattern,
        frames: extractStackFrames(err?.stack),
      }),
    );
  } else {
    console.error(err);
  }

  // Never leak stack traces, Prisma/database codes, or raw internal messages in HTTP responses.
  const responseCode =
    statusCode >= 500 || isPrismaOrDbError ? "INTERNAL_SERVER_ERROR" : logCode;
  const responseMessage = isJsonSyntaxError
    ? "Invalid JSON request body"
    : statusCode >= 500 || isPrismaOrDbError
      ? "Internal server error"
      : err.message || "Unexpected error";

  res.status(statusCode).json({
    error: {
      code: responseCode,
      message: responseMessage,
    },
  });
}
