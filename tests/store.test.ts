import { beforeEach, describe, expect, it, vi } from "vitest";

class MemoryStorage {
  private values = new Map<string, string>();
  getItem(key: string) {
    return this.values.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.values.set(key, value);
  }
  removeItem(key: string) {
    this.values.delete(key);
  }
  clear() {
    this.values.clear();
  }
}

vi.stubGlobal("localStorage", new MemoryStorage());
vi.stubGlobal("window", { dispatchEvent: () => {} });
vi.stubGlobal("CustomEvent", class {});

const { createBooking, readBookings, cancelBooking } = await import("../src/lib/store.ts");

const input = {
  requestId: "req_1",
  serviceId: "wash",
  start: Date.now() + 86_400_000,
  name: "Иван",
  phone: "+7 900 000-00-00",
  car: "Kia Rio",
};

describe("записи", () => {
  beforeEach(() => localStorage.clear());

  it("создаёт запись и не дублирует повторный запрос", () => {
    const first = createBooking("demo-detailing", input);
    const second = createBooking("demo-detailing", input);
    expect(first.error).toBeUndefined();
    expect(second.booking?.id).toBe(first.booking?.id);
    expect(readBookings("demo-detailing")).toHaveLength(1);
  });

  it("не позволяет занять больше боксов, чем есть", () => {
    const first = createBooking("demo-detailing", input);
    const second = createBooking("demo-detailing", { ...input, requestId: "req_2" });
    expect(first.error).toBeUndefined();
    expect(second.error).toBeUndefined();
    const conflict = createBooking("demo-detailing", { ...input, requestId: "req_3" });
    expect(conflict.error).toMatch(/занято/);
    expect(readBookings("demo-detailing")).toHaveLength(2);
  });

  it("не смешивает записи разных студий", () => {
    const detailing = createBooking("demo-detailing", input);
    const autoservice = createBooking("demo-autoservice", {
      ...input,
      requestId: "req_auto",
      serviceId: "diagnostics",
    });
    expect(detailing.error).toBeUndefined();
    expect(autoservice.error).toBeUndefined();
    expect(readBookings("demo-detailing")).toHaveLength(1);
    expect(readBookings("demo-autoservice")).toHaveLength(1);
    expect(readBookings("demo-autoservice")[0].id).not.toBe(detailing.booking!.id);
  });

  it("после отмены время снова свободно", () => {
    const created = createBooking("demo-detailing", input);
    cancelBooking("demo-detailing", created.booking!.id);
    const again = createBooking("demo-detailing", { ...input, requestId: "req_3" });
    expect(again.error).toBeUndefined();
    expect(readBookings("demo-detailing")).toHaveLength(2);
  });
});
