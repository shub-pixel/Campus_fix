import app from "./app.js";
import { connectDB, disconnectDB } from "./config/db.js";
import { env } from "./config/env.js";
import { logger } from "./utils/logger.js";

let server;

async function start() {
  await connectDB();
  server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, "CampusFix server listening");
  });
}

async function shutdown(signal, exitCode = 0) {
  logger.info({ signal }, "Shutting down gracefully");
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectDB();
  process.exit(exitCode);
}

process.on("SIGTERM", () => shutdown("SIGTERM", 0));
process.on("SIGINT", () => shutdown("SIGINT", 0));

process.on("unhandledRejection", (reason) => {
  logger.error({ reason }, "Unhandled promise rejection");
  shutdown("unhandledRejection", 1);
});

process.on("uncaughtException", (err) => {
  logger.error({ err: err.message }, "Uncaught exception");
  shutdown("uncaughtException", 1);
});

start().catch((err) => {
  logger.error({ err: err.message }, "Failed to start server");
  process.exit(1);
});
