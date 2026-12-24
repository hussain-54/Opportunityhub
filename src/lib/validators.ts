import { z } from "zod/v3";

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Invalid email")
  .max(255);

export const newsletterSubscribeSchema = z.object({
  email: emailSchema,
  firstName: z.string().trim().max(100).optional().nullable(),
  source: z.string().trim().max(64).optional(),
  consent: z.boolean().optional(),
});

export const contactMessageSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: emailSchema,
  subject: z.string().trim().max(200).optional().nullable(),
  message: z.string().trim().min(1).max(5000),
});

export const reportSchema = z.object({
  reason: z.string().trim().min(1).max(500),
  details: z.string().trim().max(2000).optional().nullable(),
});

export function safeParseEmail(value: unknown): string | null {
  const parsed = emailSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}
