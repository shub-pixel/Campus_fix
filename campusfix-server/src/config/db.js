import mongoose from "mongoose";
import { env } from "./env.js";
import { logger } from "../utils/logger.js";

mongoose.set("strictQuery", true);

export async function connectDB(uri = env.MONGO_URI) {
  await mongoose.connect(uri, {
    autoIndex: env.NODE_ENV !== "production",
  });
  logger.info("Connected to MongoDB");
}

export async function disconnectDB() {
  await mongoose.disconnect();
}
