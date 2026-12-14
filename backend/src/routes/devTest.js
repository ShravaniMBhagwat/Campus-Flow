// TEMPORARY DEV TEST ROUTES — DELETE BEFORE DEPLOY
import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { requireRole } from "../middleware/requireRole.js";
import { requireStageAccess } from "../middleware/requireStageAccess.js";

const router = Router();

router.get("/admin-only", authenticate, requireRole("ADMIN"), (req, res) => {
  res.json({
    ok: true,
    route: "admin-only",
    userId: req.user.id,
  });
});

router.get(
  "/stages/:stageId",
  authenticate,
  requireStageAccess("stageId"),
  (req, res) => {
    res.json({
      ok: true,
      route: "stage-access",
      stageId: Number(req.params.stageId),
      userId: req.user.id,
    });
  },
);

export default router;
