import { describe, expect, it } from "vitest";
import { studioSchema, bookingSchema, type Booking, type Studio } from "../src/lib/schema.ts";
import studioFixture from "../tenants/demo-detailing/studio.json";
import { assignBox, getAvailableSlots, intervalsForDate, localDate, nextAvailableDate } from "../src/lib/slots.ts";

const studio: Studio = studioSchema.parse(studioFixture);
const HOUR = 3_600_000;

function booking(overrides: Partial<Booking>): Booking {
  return bookingSchema.parse({
    id: "bk_test",
    requestId: "req_test",
    serviceId: studio.services[0].id,
    start: Date.now() + HOUR,
    end: Date.now() + 2 * HOUR,
    name: "Иван",
    phone: "+7 900 000-00-00",
    car: "Kia Rio",
    box: 1,
    status: "confirmed",
    paid: 0,
    createdAt: Date.now(),
    ...overrides,
  });
}

describe("расписание", () => {
  it("учитывает часовой пояс студии", () => {
    const date = localDate(Date.parse("2026-12-01T23:30:00Z"), "Europe/Moscow");
    expect(date).toBe("2026-12-02");
  });

  it("не предлагает время вне графика работы", () => {
    const date = localDate(Date.now() + 24 * HOUR, studio.timezone);
    const slots = getAvailableSlots(studio, [], studio.services[0], date);
    expect(slots.length).toBeGreaterThan(0);
    for (const slot of slots) {
      const intervals = intervalsForDate(studio, date);
      expect(intervals.some(([start, end]) => slot.start >= start && slot.end <= end)).toBe(true);
    }
  });

  it("добавляет время подготовки между машинами", () => {
    const date = localDate(Date.now() + 24 * HOUR, studio.timezone);
    const slots = getAvailableSlots(studio, [], studio.services[0], date);
    expect(slots[0].end - slots[0].start).toBe(
      (studio.services[0].durationMinutes + studio.prepMinutes) * 60_000,
    );
  });

  it("занятое время недоступно, пока не освободится бокс", () => {
    const date = localDate(Date.now() + 24 * HOUR, studio.timezone);
    const slots = getAvailableSlots(studio, [], studio.services[0], date);
    const chosen = slots[0];
    const busy = booking({
      start: chosen.start + 60_000,
      end: chosen.end + 60_000,
      box: 1,
    });
    const second = booking({
      id: "bk_test_2",
      requestId: "req_test_2",
      start: chosen.start + 60_000,
      end: chosen.end + 60_000,
      box: 2,
    });
    expect(assignBox(studio, [busy, second], chosen.start, chosen.end)).toBeNull();
    expect(getAvailableSlots(studio, [busy, second], studio.services[0], date).find((item) => item.start === chosen.start)?.available).toBe(false);
  });

  it("отменённая запись освобождает бокс", () => {
    const date = localDate(Date.now() + 24 * HOUR, studio.timezone);
    const slots = getAvailableSlots(studio, [], studio.services[0], date);
    const cancelled = booking({ start: slots[0].start, end: slots[0].end, status: "cancelled" });
    expect(getAvailableSlots(studio, [cancelled], studio.services[0], date).find((item) => item.start === slots[0].start)?.available).toBe(true);
  });

  it("находит ближайшую дату, если сегодня окон нет", () => {
    const result = nextAvailableDate(studio, [], studio.services[0], localDate(Date.now(), studio.timezone));
    expect(result).not.toBeNull();
  });

  it("после закрытия предлагает следующий рабочий день", () => {
    const now = Date.parse("2026-12-03T20:30:00+03:00");
    const today = localDate(now, studio.timezone);
    expect(today).toBe("2026-12-03");
    expect(nextAvailableDate(studio, [], studio.services[0], today, now)).toBe("2026-12-04");
  });
});
