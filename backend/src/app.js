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
import devTestRouter from "./routes/devTest.js";
import healthRouter from "./routes/health.js";
import staffRouter from "./routes/staff.js";
import studentRouter from "./routes/student.js";

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: env.FRONTEND_ORIGIN,
    credentials: true,
  }),
);
app.use(express.json());

app.use("/api/health", healthRouter);
app.use("/api/auth", authRouter);
app.use("/api/admin", adminRouter);
app.use("/api/admin", adminImportRouter);
app.use("/api/admin", adminManageRouter);
app.use("/api/staff", staffRouter);
app.use("/api/student", studentRouter);

if (env.NODE_ENV === "development") {
  app.use("/api/dev-test", devTestRouter);
}

app.use(notFound);
app.use(errorHandler);

export default app;
