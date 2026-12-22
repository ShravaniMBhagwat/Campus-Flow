import { verifyAuthToken } from "../lib/jwt.js";
import { prisma } from "../lib/prisma.js";

export function formatAuthUser(user) {
  return {
    id: user.id,
    name: user.name,
    role: user.role,
    departmentId: user.departmentId,
    stageIds: (user.staffStages || []).map((entry) => entry.stageId),
  };
}

export async function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      error: {
        code: "UNAUTHORIZED",
        message: "Authentication required",
      },
    });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({
      error: {
        code: "UNAUTHORIZED",
        message: "Authentication required",
      },
    });
  }

  let payload;
  try {
    payload = verifyAuthToken(token);
  } catch (err) {
    const isExpired = err?.name === "TokenExpiredError";
    return res.status(401).json({
      error: {
        code: isExpired ? "TOKEN_EXPIRED" : "INVALID_TOKEN",
        message: isExpired ? "Token expired" : "Invalid token",
      },
    });
  }

  const role = payload?.role;
  if (role !== "ADMIN" && role !== "STAFF") {
    return res.status(401).json({
      error: {
        code: "INVALID_TOKEN",
        message: "Invalid token",
      },
    });
  }

  const userId = Number(payload.sub);
  if (!Number.isInteger(userId) || userId <= 0) {
    return res.status(401).json({
      error: {
        code: "INVALID_TOKEN",
        message: "Invalid token",
      },
    });
  }

  try {
    // Reload user from DB on every request so role/stage changes and deactivations take effect immediately.
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        staffStages: {
          select: { stageId: true },
        },
      },
    });

    if (
      !user ||
      !user.isActive ||
      Number(payload.tokenVersion) !== user.tokenVersion
    ) {
      return res.status(401).json({
        error: {
          code: "UNAUTHORIZED",
          message: "User account is inactive or no longer exists",
        },
      });
    }

    req.user = formatAuthUser(user);
    return next();
  } catch (err) {
    return next(err);
  }
}
