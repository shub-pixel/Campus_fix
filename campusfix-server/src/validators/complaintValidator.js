import { z } from "zod";
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES,
} from "../models/Complaint.js";
import { objectIdSchema } from "./common.js";

export const createComplaintSchema = z
  .object({
    title: z.string().trim().min(3, "Title must be at least 3 characters").max(160),
    description: z.string().trim().min(10, "Description must be at least 10 characters").max(3000),
    category: z.enum(COMPLAINT_CATEGORIES),
    location: z.string().trim().min(2, "Location is required").max(160),
    priority: z.enum(COMPLAINT_PRIORITIES).default("Medium"),
  })
  .strict();

export const mineQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
  })
  .strict();

export const listComplaintsQuerySchema = z
  .object({
    status: z.enum(COMPLAINT_STATUSES).optional(),
    category: z.enum(COMPLAINT_CATEGORIES).optional(),
    priority: z.enum(COMPLAINT_PRIORITIES).optional(),
    search: z.string().trim().max(100).optional(),
    sort: z.enum(["newest", "oldest", "priority"]).default("newest"),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
  })
  .strict();

export const assignComplaintSchema = z
  .object({
    staffId: objectIdSchema,
  })
  .strict();

export const updateStatusSchema = z
  .object({
    status: z.enum(COMPLAINT_STATUSES),
    resolutionNotes: z.string().trim().max(1500).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.status === "Resolved" && (!data.resolutionNotes || data.resolutionNotes.trim().length < 3)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["resolutionNotes"],
        message: "Resolution notes are required when marking a complaint as Resolved",
      });
    }
  });

export const feedbackSchema = z
  .object({
    rating: z.number().int().min(1).max(5),
    comment: z.string().trim().max(1000).optional(),
  })
  .strict();
