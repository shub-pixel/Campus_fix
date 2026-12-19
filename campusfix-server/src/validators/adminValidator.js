import { z } from "zod";
import { passwordSchema } from "./authValidator.js";

export const createStaffSchema = z
  .object({
    name: z.string().trim().min(2, "Name is too short").max(100),
    email: z.string().trim().toLowerCase().email("Invalid email address").max(160),
    password: passwordSchema,
    department: z.string().trim().min(2, "Department is required").max(100),
  })
  .strict();
