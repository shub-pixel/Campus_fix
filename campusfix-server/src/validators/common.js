import mongoose from "mongoose";
import { z } from "zod";

export const objectIdSchema = z
  .string({ required_error: "ID is required" })
  .refine((val) => mongoose.Types.ObjectId.isValid(val), "Invalid ID format");

export const idParamSchema = z
  .object({
    id: objectIdSchema,
  })
  .strict();
