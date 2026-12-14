import { env } from "../config/env.js";

export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  const statusCode = err.statusCode || err.status || 500;
  const code = err.code || "INTERNAL_SERVER_ERROR";
  const isProd = env.NODE_ENV === "production";

  if (!isProd) {
    console.error(err);
  }

  res.status(statusCode).json({
    error: {
      code,
      message:
        isProd && statusCode >= 500
          ? "Internal server error"
          : err.message || "Unexpected error",
    },
  });
}
