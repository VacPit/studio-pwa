import { CalendarX, Download } from "@phosphor-icons/react";
import { Link } from "react-router-dom";
import { useStudio } from "../context";
import { formatSlot } from "../lib/slots";
import { cancelBooking } from "../lib/store";
import { downloadIcs } from "../lib/reminder";

export function MyBooking() {
  const { studio, bookings, refetch } = useStudio();
  const active = bookings.filter((item) => item.status !== "cancelled");

  return (
    <section className="section">
      <div className="section-head">
        <span className="eyebrow">Без входа</span>
        <h1>Моя запись</h1>
        <p>Записи этого браузера. Отмена — не позднее чем за {studio.cancellationHours} ч.</p>
      </div>
      {active.length === 0 && <div className="panel empty">Записей пока нет. <Link to={`/s/${studio.slug}/booking`}>Записаться →</Link></div>}
      <div className="booking-list">
        {active.map((booking) => {
          const service = studio.services.find((item) => item.id === booking.serviceId);
          const canCancel = booking.start - Date.now() > studio.cancellationHours * 3_600_000;
          return (
            <article className="panel booking-row" key={booking.id}>
              <div>
                <h3>{service?.name ?? "Услуга"}</h3>
                <p>{formatSlot(studio, booking.start)} · бокс {booking.box}</p>
                <p className="micro">{booking.name} · {booking.phone} · {booking.car}</p>
                <p className="micro">Статус: {booking.status} · оплачено {booking.paid} ₽</p>
              </div>
              <div className="row-actions compact">
                {service && <button className="btn ghost small" type="button" onClick={() => downloadIcs(studio, booking, service)}><Download size={16} /> .ics</button>}
                <button className="btn danger small" type="button" disabled={!canCancel} onClick={() => { cancelBooking(studio.slug, booking.id); refetch(); }}>
                  <CalendarX size={16} /> Отменить
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
