import type { Booking, Service, Studio } from "./schema";

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function icsDate(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;
}

export function downloadIcs(studio: Studio, booking: Booking, service: Service): void {
  const reminder = booking.start - 24 * 60 * 60 * 1000;
  const body = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Studio PWA//RU",
    "BEGIN:VEVENT",
    `UID:${booking.id}@studio-pwa`,
    `DTSTAMP:${icsDate(booking.createdAt)}`,
    `DTSTART:${icsDate(booking.start)}`,
    `DTEND:${icsDate(booking.end)}`,
    `SUMMARY:${studio.name}: ${service.name}`,
    `DESCRIPTION:${booking.name}, ${booking.phone}, ${booking.car}`,
    `LOCATION:${studio.address}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "TRIGGER:-PT24H",
    "DESCRIPTION:Запись завтра",
    "END:VALARM",
    `X-REMINDER-AT:${icsDate(reminder)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  const blob = new Blob([body], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `zapis-${booking.id}.ics`;
  link.click();
  URL.revokeObjectURL(url);
}

export async function enableDayBeforeReminder(title: string, start: number): Promise<"enabled" | "unavailable" | "denied"> {
  if (!("Notification" in window)) return "unavailable";
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return "denied";
  const delay = start - 24 * 60 * 60 * 1000 - Date.now();
  if (delay > 0 && delay < 2_147_483_647) {
    window.setTimeout(() => new Notification(title, { body: "Запись в студию завтра" }), delay);
  }
  return "enabled";
}
