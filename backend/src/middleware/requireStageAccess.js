import { ADMIN_CAN_ACT_ON_STAGES } from "../config/permissions.js";

export function requireStageAccess(paramName = "stageId") {
  return (req, res, next) => {
    const stageId = Number(req.params[paramName]);
    if (!Number.isInteger(stageId) || stageId <= 0) {
      return res.status(400).json({
        error: {
          code: "INVALID_STAGE_ID",
          message: `Valid ${paramName} parameter is required`,
        },
      });
    }

    if (req.user?.role === "ADMIN") {
      if (ADMIN_CAN_ACT_ON_STAGES) {
        return next();
      }
      return res.status(403).json({
        error: {
          code: "FORBIDDEN",
          message: "Admins are not permitted to act on stages",
        },
      });
    }

    if (req.user?.role === "STAFF" && req.user.stageIds.includes(stageId)) {
      return next();
    }

    return res.status(403).json({
      error: {
        code: "FORBIDDEN",
        message: "You are not assigned to this stage",
      },
    });
  };
}
