import { getStudio } from "./config";
import { assignBox } from "./slots";
import { bookingSchema, type Booking, type BookingInput, type Studio } from "./schema";

const keyBookings = (slug: string) => `studio-pwa:${slug}:bookings`;
const keyConfig = (slug: string) => `studio-pwa:${slug}:config`;
const keyOwner = (slug: string) => `studio-pwa:${slug}:owner`;

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  localStorage.setItem(key, JSON.stringify(value));
  window.dispatchEvent(new CustomEvent("studio-pwa:update", { detail: key }));
}

export function effectiveStudio(slug: string): Studio | undefined {
  const base = getStudio(slug);
  if (!base) return undefined;
  const override = read<Partial<Studio>>(keyConfig(slug), {});
  return { ...base, ...override };
}

export function readBookings(slug: string): Booking[] {
  return read<Booking[]>(keyBookings(slug), [])
    .map((item) => bookingSchema.safeParse(item))
    .filter((result) => result.success)
    .map((result) => (result as { success: true; data: Booking }).data);
}

export function saveBookings(slug: string, bookings: Booking[]): void {
  write(keyBookings(slug), bookings);
}

export interface CreateResult {
  booking?: Booking;
  error?: string;
}

export function createBooking(slug: string, input: BookingInput): CreateResult {
  const studio = effectiveStudio(slug);
  if (!studio) return { error: "Студия не найдена" };
  const bookings = readBookings(slug);
  const existing = bookings.find((item) => item.requestId === input.requestId);
  if (existing) return { booking: existing };

  const service = studio.services.find((item) => item.id === input.serviceId);
  if (!service) return { error: "Услуга не найдена" };
  const end = input.start + (service.durationMinutes + studio.prepMinutes) * 60 * 1000;
  const box = assignBox(studio, bookings, input.start, end);
  if (box === null) return { error: "Это время уже занято. Выберите другое." };

  const booking: Booking = {
    ...input,
    id: `bk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    end,
    box,
    status: "confirmed",
    paid: 0,
    createdAt: Date.now(),
  };
  const parsed = bookingSchema.safeParse(booking);
  if (!parsed.success) return { error: "Проверьте данные записи" };
  saveBookings(slug, [...bookings, parsed.data]);
  return { booking: parsed.data };
}

export function cancelBooking(slug: string, id: string): void {
  saveBookings(slug, readBookings(slug).map((item) => (item.id === id ? { ...item, status: "cancelled" } : item)));
}

export function updateBooking(slug: string, id: string, patch: Partial<Booking>): void {
  saveBookings(slug, readBookings(slug).map((item) => (item.id === id ? { ...item, ...patch } : item)));
}

export function saveStudioOverride(slug: string, patch: Partial<Studio>): void {
  const current = read<Partial<Studio>>(keyConfig(slug), {});
  write(keyConfig(slug), { ...current, ...patch });
}

export function resetStudioOverride(slug: string): void {
  localStorage.removeItem(keyConfig(slug));
}

export function ownerSession(slug: string): { email: string } | null {
  return read<{ email: string } | null>(keyOwner(slug), null);
}

export function setOwnerSession(slug: string, email: string): void {
  write(keyOwner(slug), { email });
}

export function clearOwnerSession(slug: string): void {
  localStorage.removeItem(keyOwner(slug));
}
