import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { notFound } from "./middleware/notFound.js";
import adminRouter from "./routes/admin.js";
import adminImportRouter from "./routes/adminImport.js";
import adminManageRouter from "./routes/adminManage.js";
import authRouter from "./routes/auth.js";
import healthRouter from "./routes/health.js";
import staffRouter from "./routes/staff.js";
import studentRouter from "./routes/student.js";

const app = express();

if (env.NODE_ENV === "production") {
  // Trust the first proxy hop (e.g. Render) so req.ip reflects the real client IP.
  app.set("trust proxy", 1);
}

app.use(helmet());
app.use(
  cors({
    origin: (reqOrigin, callback) => {
      if (!reqOrigin || reqOrigin === env.FRONTEND_ORIGIN) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);
app.use(express.json({ limit: "256kb" }));

app.use("/api/health", healthRouter);
app.use("/api/auth", authRouter);
app.use("/api/admin", adminRouter);
app.use("/api/admin", adminImportRouter);
app.use("/api/admin", adminManageRouter);
app.use("/api/staff", staffRouter);
app.use("/api/student", studentRouter);

app.use(notFound);
app.use(errorHandler);

export default app;
