import { format, addDays } from "date-fns";
import { fromZonedTime, toZonedTime } from "date-fns-tz";
import type { Booking, Service, Studio } from "./schema";

export interface Slot {
  start: number;
  end: number;
  available: boolean;
}

const STEP = 30 * 60 * 1000;

const dayNames = ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];

export function formatWorkingHours(studio: Studio): string {
  return studio.workingHours
    .slice()
    .sort((a, b) => a.day - b.day)
    .map((item) => `${dayNames[item.day]} ${item.open}–${item.close}`)
    .join(" · ");
}

export function localDate(ms: number, tz: string): string {
  return format(toZonedTime(new Date(ms), tz), "yyyy-MM-dd");
}

export function weekday(ms: number, tz: string): number {
  const iso = Number(format(toZonedTime(new Date(ms), tz), "i"));
  return iso === 7 ? 0 : iso;
}

export function intervalsForDate(studio: Studio, dateISO: string): Array<[number, number]> {
  const day = weekday(fromZonedTime(`${dateISO}T12:00:00`, studio.timezone).getTime(), studio.timezone);
  const rule = studio.workingHours.find((item) => item.day === day);
  if (!rule) return [];
  const start = fromZonedTime(`${dateISO}T${rule.open}:00`, studio.timezone).getTime();
  const end = fromZonedTime(`${dateISO}T${rule.close}:00`, studio.timezone).getTime();
  return end > start ? [[start, end]] : [];
}

function isWorkingMoment(studio: Studio, ms: number): boolean {
  const date = localDate(ms, studio.timezone);
  return intervalsForDate(studio, date).some(([start, end]) => ms >= start && ms < end);
}

function fitsWorking(studio: Studio, start: number, end: number): boolean {
  for (let t = start; t < end; t += STEP) {
    const chunkEnd = Math.min(t + STEP, end);
    if (!isWorkingMoment(studio, t) || !isWorkingMoment(studio, chunkEnd - 1)) return false;
  }
  return true;
}

function activeBookings(bookings: Booking[]): Booking[] {
  return bookings.filter((item) => item.status !== "cancelled");
}

export function overlapping(bookings: Booking[], start: number, end: number): Booking[] {
  return activeBookings(bookings).filter((item) => item.start < end && item.end > start);
}

export function assignBox(studio: Studio, bookings: Booking[], start: number, end: number): number | null {
  const busy = new Set(overlapping(bookings, start, end).map((item) => item.box));
  for (let box = 1; box <= studio.boxes; box += 1) {
    if (!busy.has(box)) return box;
  }
  return null;
}

export function getAvailableSlots(
  studio: Studio,
  bookings: Booking[],
  service: Service,
  dateISO: string,
  nowMs = Date.now(),
): Slot[] {
  const duration = (service.durationMinutes + studio.prepMinutes) * 60 * 1000;
  const intervals = intervalsForDate(studio, dateISO);
  const slots: Slot[] = [];
  for (const [dayStart, dayEnd] of intervals) {
    for (let start = dayStart; start + duration <= dayEnd; start += STEP) {
      if (start < nowMs + STEP) continue;
      const end = start + duration;
      if (!fitsWorking(studio, start, end)) continue;
      const box = assignBox(studio, bookings, start, end);
      slots.push({ start, end, available: box !== null });
    }
  }
  return slots;
}

export function nextAvailableDate(studio: Studio, bookings: Booking[], service: Service, fromISO: string, nowMs = Date.now()): string | null {
  for (let offset = 0; offset < 60; offset += 1) {
    const date = format(addDays(fromZonedTime(`${fromISO}T12:00:00`, studio.timezone), offset), "yyyy-MM-dd");
    const slots = getAvailableSlots(studio, bookings, service, date, nowMs).filter((slot) => slot.available);
    if (slots.length) return date;
  }
  return null;
}

export function formatSlot(studio: Studio, ms: number): string {
  return format(toZonedTime(new Date(ms), studio.timezone), "d MMM, HH:mm");
}
