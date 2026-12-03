import { useMemo, useState } from "react";
import { CalendarCheck, Check, Download } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { format } from "date-fns";
import { z } from "zod";
import { useSearchParams } from "react-router-dom";
import { useStudio } from "../context";
import { getAvailableSlots, formatSlot, localDate, nextAvailableDate } from "../lib/slots";
import { createBooking } from "../lib/store";
import { downloadIcs, enableDayBeforeReminder } from "../lib/reminder";
import type { Booking as BookingType } from "../lib/schema";

const contactSchema = z.object({
  name: z.string().min(2, "Укажите имя"),
  phone: z.string().regex(/^\+?[\d\s()\-]{10,20}$/, "Проверьте телефон"),
  car: z.string().min(2, "Укажите автомобиль"),
});

export function BookingPage() {
  const { studio, bookings, refetch } = useStudio();
  const [params] = useSearchParams();
  const [serviceId, setServiceId] = useState(params.get("service") ?? studio.services[0].id);
  const service = studio.services.find((item) => item.id === serviceId) ?? studio.services[0];
  const [date, setDate] = useState(
    () =>
      nextAvailableDate(studio, bookings, service, localDate(Date.now(), studio.timezone)) ??
      localDate(Date.now(), studio.timezone),
  );
  const [start, setStart] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [car, setCar] = useState("");
  const [requestId] = useState(() => crypto.randomUUID());
  const [error, setError] = useState("");
  const [done, setDone] = useState<BookingType | null>(null);
  const [reminder, setReminder] = useState("");

  const slots = useMemo(
    () => getAvailableSlots(studio, bookings, service, date),
    [studio, bookings, service, date],
  );
  const mutation = useMutation<BookingType, Error>({
    mutationFn: async () => {
      const parsed = contactSchema.safeParse({ name, phone, car });
      if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Проверьте данные");
      if (start === null) throw new Error("Выберите свободное время");
      const result = createBooking(studio.slug, {
        requestId,
        serviceId: service.id,
        start,
        name: parsed.data.name,
        phone: parsed.data.phone,
        car: parsed.data.car,
      });
      if (result.error) throw new Error(result.error);
      return result.booking!;
    },
    onSuccess: (booking) => {
      setDone(booking);
      refetch();
    },
    onError: (cause) => setError(cause.message || "Ошибка записи"),
  });

  if (done) {
    return (
      <section className="section success-panel panel">
        <Check size={44} weight="duotone" className="success-icon" />
        <h1>Запись подтверждена</h1>
        <p>{formatSlot(studio, done.start)} · {service.name} · бокс {done.box}</p>
        <p className="micro">Номер записи {done.id}. Покажите его на ресепшене.</p>
        <div className="row-actions">
          <button
            className="btn primary"
            type="button"
            onClick={() => void enableDayBeforeReminder(`Завтра запись в ${studio.name}`, done.start).then((r) => setReminder(r === "enabled" ? "Напоминание включено" : r === "denied" ? "Разрешите уведомления в браузере" : "Уведомления недоступны — скачайте календарь"))}
          >
            <CalendarCheck size={18} /> Напомнить за сутки
          </button>
          <button className="btn ghost" type="button" onClick={() => downloadIcs(studio, done, service)}>
            <Download size={18} /> В календарь
          </button>
        </div>
        {reminder && <p className="micro">{reminder}</p>}
      </section>
    );
  }

  return (
    <section className="section booking-page">
      <div className="section-head">
        <span className="eyebrow">Шаг 1 из 2</span>
        <h1>Запись в студию</h1>
        <p>Свободное время считаем по графику, боксам и длительности услуги.</p>
      </div>

      <div className="booking-grid">
        <div className="panel">
          <label className="field">
            <span>Услуга</span>
            <select value={serviceId} onChange={(event) => { setServiceId(event.target.value); setStart(null); }}>
              {studio.services.map((item) => (
                <option key={item.id} value={item.id}>{item.name} — {item.price} ₽</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Дата</span>
            <input type="date" value={date} min={localDate(Date.now(), studio.timezone)} onChange={(event) => { setDate(event.target.value); setStart(null); }} />
          </label>
          <p className="micro">{service.durationMinutes} мин работа + {studio.prepMinutes} мин подготовка. Цена {service.price} ₽.</p>
        </div>

        <div className="panel">
          <h2>Свободное время</h2>
          {slots.length === 0 && (
            <div className="empty-day">
              <p>На эту дату свободного времени нет.</p>
              <button
                type="button"
                className="btn ghost"
                onClick={() => {
                  const next = nextAvailableDate(studio, bookings, service, date);
                  if (next) setDate(next);
                }}
              >
                Ближайшая свободная дата
              </button>
            </div>
          )}
          <div className="slot-grid">
            {slots.map((slot) => (
              <button
                key={slot.start}
                type="button"
                disabled={!slot.available}
                className={`slot ${start === slot.start ? "selected" : ""} ${slot.available ? "" : "busy"}`}
                onClick={() => setStart(slot.start)}
                title={slot.available ? format(new Date(slot.start), "HH:mm") : "Занято"}
              >
                {formatSlot(studio, slot.start).split(", ")[1]}
                {!slot.available && <small>занято</small>}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="panel contact-form">
        <div className="section-head"><span className="eyebrow">Шаг 2 из 2</span><h2>Ваши данные</h2></div>
        <label className="field"><span>Имя</span><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Иван" /></label>
        <label className="field"><span>Телефон</span><input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+7 900 000-00-00" /></label>
        <label className="field"><span>Автомобиль</span><input value={car} onChange={(e) => setCar(e.target.value)} placeholder="Kia Rio, 2020" /></label>
        {error && <p className="error-text">{error}</p>}
        <button className="btn primary wide" type="button" disabled={mutation.isPending} onClick={() => mutation.mutate()}>
          {mutation.isPending ? "Отправляем…" : "Подтвердить запись"}
        </button>
        <p className="micro">Повторное нажатие не создаст копию: запрос защищён идентификатором.</p>
      </div>
    </section>
  );
}
