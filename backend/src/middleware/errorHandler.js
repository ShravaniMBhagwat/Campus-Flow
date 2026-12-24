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
  const statusCode = isJsonSyntaxError ? 400 : err.statusCode || err.status || 500;
  const code = isJsonSyntaxError ? "BAD_JSON" : err.code || "INTERNAL_SERVER_ERROR";
  const isProd = env.NODE_ENV === "production";

  if (isProd) {
    const routePattern = req.route?.path
      ? `${req.baseUrl || ""}${req.route.path}`
      : req.baseUrl || req.path;
    console.error(
      JSON.stringify({
        name: err?.name || "Error",
        code,
        status: statusCode,
        method: req.method,
        route: routePattern,
        frames: extractStackFrames(err?.stack),
      }),
    );
  } else {
    console.error(err);
  }

  res.status(statusCode).json({
    error: {
      code,
      message: isJsonSyntaxError
        ? "Invalid JSON request body"
        : isProd && statusCode >= 500
          ? "Internal server error"
          : err.message || "Unexpected error",
    },
  });
}
