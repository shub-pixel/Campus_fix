import bcrypt from "bcrypt";
import { connectDB, disconnectDB } from "../config/db.js";
import { env } from "../config/env.js";
import { User } from "../models/User.js";
import { logger } from "../utils/logger.js";

if (env.NODE_ENV === "production") {
  console.error("Refusing to run dev seed script when NODE_ENV=production");
  process.exit(1);
}

const SAMPLE_STAFF = [
  {
    name: "Rohan Verma",
    email: "rohan.staff@campus.edu",
    department: "IT & Networking",
    role: "staff",
  },
  {
    name: "Meera Joshi",
    email: "meera.staff@campus.edu",
    department: "Electrical Maintenance",
    role: "staff",
  },
  {
    name: "Suresh Nair",
    email: "suresh.staff@campus.edu",
    department: "Plumbing & Facilities",
    role: "staff",
  },
];

async function run() {
  await connectDB();

  const adminEmail = (process.env.ADMIN_EMAIL || "admin@campus.edu").toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || "AdminPass123";

  const existingAdmin = await User.findOne({ email: adminEmail });
  if (!existingAdmin) {
    const hash = await bcrypt.hash(adminPassword, 12);
    await User.create({
      name: process.env.ADMIN_NAME || "CampusFix Admin",
      email: adminEmail,
      password: hash,
      department: "Administration",
      role: "admin",
    });
    logger.info({ email: adminEmail }, "Seeded dev admin account");
  }

  for (const member of SAMPLE_STAFF) {
    const exists = await User.exists({ email: member.email });
    if (!exists) {
      const hash = await bcrypt.hash("StaffPass123", 12);
      await User.create({ ...member, password: hash });
      logger.info({ email: member.email }, "Seeded sample staff account");
    }
  }

  await disconnectDB();
}

run().catch(async (err) => {
  logger.error({ err: err.message }, "Dev seed failed");
  await disconnectDB();
  process.exit(1);
});
