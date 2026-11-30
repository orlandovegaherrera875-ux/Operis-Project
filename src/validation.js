import { z } from "zod";

// Zod strips any key not listed here, preventing mass assignment.
const scope = z.enum(["LOCAL", "REMOTE"]);
const providerType = z.enum(["Independent Provider", "Company", "Specialist"]);
const distanceKm = z.number().min(0).max(500).nullable().optional();
const shortText = (min, max) => z.string().trim().min(min).max(max);

export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(8).max(72),
  name: shortText(2, 80),
  type: providerType.default("Independent Provider"),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(72),
});

export const profileSchema = z
  .object({
    name: shortText(2, 80),
    role: shortText(2, 100),
    type: providerType,
    headquarters: shortText(2, 100),
    bio: z.string().trim().max(1000),
  })
  .partial();

export const serviceSchema = z.object({
  title: shortText(3, 120),
  scope,
  category: shortText(2, 60),
  locationLabel: shortText(1, 80),
  distanceKm,
  rate: z.number().positive().max(1_000_000),
  unit: shortText(1, 20),
  description: shortText(10, 2000),
});

export const promotionSchema = z.object({
  title: shortText(3, 120),
  discountPercent: z.number().int().min(1).max(100),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{3,24}$/, "Code must be 3-24 letters, digits, - or _"),
  scope,
  locationLabel: shortText(1, 80),
  distanceKm,
  expiresAt: z.coerce.date().refine((d) => d.getTime() > Date.now(), "Must be in the future"),
  description: shortText(10, 2000),
});

export const postSchema = z.object({
  content: z.string().trim().max(2000).default(""),
  photoUrl: z
    .string()
    .regex(/^data:image\/(?:jpeg|png|gif|webp);base64,[A-Za-z0-9+/]+={0,2}$/)
    .max(1_500_000)
    .nullable()
    .optional(),
  linkUrl: z.string().url().max(500).nullable().optional(),
  category: shortText(2, 60),
  scope,
  locationLabel: shortText(1, 80),
  distanceKm,
});

export const contractCreateSchema = z.object({
  serviceId: z.string().min(1).max(64),
});

export const contractStatusSchema = z.object({
  status: z.enum(["IN_PROGRESS", "COMPLETED", "CANCELLED"]),
});

export const messageSchema = z.object({
  receiverId: z.string().min(1).max(64),
  text: shortText(1, 2000),
});

export const copilotSchema = z.object({
  prompt: shortText(1, 500),
  activeChatProviderId: z.string().max(64).optional(),
});

/** Remote items have no distance; local items default to null if omitted. */
export function normalizeDistance(data) {
  return { ...data, distanceKm: data.scope === "REMOTE" ? null : data.distanceKm ?? null };
}