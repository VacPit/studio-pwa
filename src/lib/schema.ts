import { z } from "zod";

export const serviceSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().default(""),
  price: z.number().nonnegative(),
  durationMinutes: z.number().int().min(15).max(60 * 48),
});

export const galleryItemSchema = z.object({
  id: z.string().min(1),
  photo: z.string().min(1),
  caption: z.string().default(""),
});

export const infoCardSchema = z.object({
  title: z.string().min(1),
  text: z.string().min(1),
});

export const workingHourSchema = z.object({
  day: z.number().int().min(0).max(6),
  open: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  close: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
});

export const bookingSchema = z.object({
  id: z.string().min(1),
  requestId: z.string().min(1),
  serviceId: z.string().min(1),
  start: z.number().int(),
  end: z.number().int(),
  name: z.string().min(2),
  phone: z.string().regex(/^\+?[\d\s()\-]{10,20}$/),
  car: z.string().min(2),
  box: z.number().int().min(1),
  status: z.enum(["confirmed", "accepted", "ready", "cancelled"]),
  paid: z.number().nonnegative(),
  createdAt: z.number().int(),
});

export const studioSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  status: z.enum(["sample", "live"]),
  name: z.string().min(1),
  tagline: z.string().min(1),
  description: z.string().min(1),
  theme: z.enum(["detailing", "autoservice"]),
  address: z.string().min(1),
  phone: z.string().min(1),
  email: z.string().email(),
  mapUrl: z.string().url().or(z.literal("")),
  timezone: z.string().min(1),
  workingHours: z.array(workingHourSchema).min(1),
  boxes: z.number().int().min(1).max(20),
  prepMinutes: z.number().int().min(0).max(240),
  cancellationHours: z.number().int().min(0).max(168),
  heroPhoto: z.string().min(1),
  logo: z.string().min(1),
  infoCards: z.array(infoCardSchema).length(3),
  services: z.array(serviceSchema).min(1),
  gallery: z.array(galleryItemSchema).min(1),
  owner: z.object({ email: z.string().email(), password: z.string().min(6) }),
  assistantEndpoint: z.string().default(""),
});

export type Studio = z.infer<typeof studioSchema>;
export type Service = z.infer<typeof serviceSchema>;
export type Booking = z.infer<typeof bookingSchema>;
export type BookingInput = Omit<Booking, "id" | "status" | "paid" | "createdAt" | "box" | "end">;
