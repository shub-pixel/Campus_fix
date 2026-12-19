import cors from "cors";
import express from "express";
import mongoSanitize from "express-mongo-sanitize";
import helmet from "helmet";
import hpp from "hpp";
import morgan from "morgan";
import { allowedOrigins, env } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middleware/error.js";
import { globalLimiter } from "./middleware/rateLimit.js";
import adminRoutes from "./routes/adminRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import complaintRoutes from "./routes/complaintRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import { HttpError } from "./utils/httpError.js";
import { logger } from "./utils/logger.js";

const app = express();

// Trust first proxy hop (e.g. Render load balancer) for accurate IP rate limiting & proto checks
app.set("trust proxy", 1);
app.disable("x-powered-by");

if (env.NODE_ENV === "production") {
  app.use((req, res, next) => {
    const proto = req.header("x-forwarded-proto");
    if (proto && proto !== "https") {
      if (req.method === "GET" || req.method === "HEAD") {
        return res.redirect(301, `https://${req.header("host")}${req.originalUrl}`);
      }
      return res.status(403).json({ message: "HTTPS is required" });
    }
    next();
  });
}

app.use(helmet());

app.use(
  cors({
    origin(origin, callback) {
      // Allow non-browser requests (e.g. curl, server-to-server, Supertest) with no Origin header
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) return callback(null, true);
      return callback(new HttpError(403, "Origin not allowed by CORS"));
    },
    credentials: true,
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use(globalLimiter);
app.use(express.json({ limit: "10kb" }));
app.use(express.urlencoded({ extended: false, limit: "10kb" }));
app.use(mongoSanitize());
app.use(hpp());

app.use(
  morgan("combined", {
    skip: () => env.NODE_ENV === "test",
    stream: {
      write: (message) => logger.info(message.trim()),
    },
  })
);

const healthHandler = (_req, res) => {
  res.status(200).json({
    status: "ok",
    environment: env.NODE_ENV,
    timestamp: new Date().toISOString(),
  });
};

app.get("/health", healthHandler);
app.get("/api/health", healthHandler);

app.use("/api/auth", authRoutes);
app.use("/api/complaints", complaintRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/notifications", notificationRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
