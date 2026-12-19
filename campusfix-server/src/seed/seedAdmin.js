import bcrypt from "bcrypt";
import { z } from "zod";
import { connectDB, disconnectDB } from "../config/db.js";
import { User } from "../models/User.js";
import { logger } from "../utils/logger.js";
import { passwordSchema } from "../validators/authValidator.js";

const adminEnvSchema = z.object({
  ADMIN_NAME: z.string().trim().min(2).default("CampusFix Admin"),
  ADMIN_EMAIL: z.string().trim().toLowerCase().email("ADMIN_EMAIL must be a valid email"),
  ADMIN_PASSWORD: passwordSchema,
  ADMIN_DEPARTMENT: z.string().trim().min(2).default("Administration"),
});

async function run() {
  const parsed = adminEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error("Invalid ADMIN_* environment variables:");
    for (const issue of parsed.error.issues) {
      console.error(` - ${issue.path.join(".")}: ${issue.message}`);
    }
    process.exit(1);
  }

  const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_DEPARTMENT } = parsed.data;

  await connectDB();

  const existing = await User.findOne({ email: ADMIN_EMAIL });
  if (existing) {
    logger.info({ email: ADMIN_EMAIL }, "Admin account already exists; skipping");
    await disconnectDB();
    return;
  }

  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);
  await User.create({
    name: ADMIN_NAME,
    email: ADMIN_EMAIL,
    password: passwordHash,
    department: ADMIN_DEPARTMENT,
    role: "admin",
  });

  logger.info({ email: ADMIN_EMAIL }, "Seeded admin account");
  await disconnectDB();
}

run().catch(async (err) => {
  logger.error({ err: err.message }, "Admin seed failed");
  await disconnectDB();
  process.exit(1);
});
