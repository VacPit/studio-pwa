import { useMemo, useState } from "react";
import { ChatCircle, Check, Download, Money, Plus, Trash, UploadSimple } from "@phosphor-icons/react";
import { addDays, isWithinInterval, startOfDay, endOfDay } from "date-fns";
import { z } from "zod";
import { useStudio } from "../context";
import { formatSlot, localDate } from "../lib/slots";
import {
  clearOwnerSession,
  createBooking,
  ownerSession,
  saveBookings,
  saveStudioOverride,
  setOwnerSession,
  updateBooking,
} from "../lib/store";
import type { Booking, Studio } from "../lib/schema";

const loginSchema = z.object({ email: z.string().email(), password: z.string().min(6) });

function ownerAnswer(studio: Studio, bookings: Booking[], question: string): string {
  const text = question.toLowerCase();
  const now = Date.now();
  if (text.includes("завтра")) {
    const tomorrow = addDays(new Date(now), 1);
    const items = bookings.filter((b) => b.status !== "cancelled" && isWithinInterval(b.start, { start: startOfDay(tomorrow).getTime(), end: endOfDay(tomorrow).getTime() }));
    return items.length ? `Завтра ${items.length} записей: ${items.map((b) => formatSlot(studio, b.start)).join("; ")}.` : "Завтра записей нет.";
  }
  if (text.includes("недел") || text.includes("машин")) {
    const count = bookings.filter((b) => b.status !== "cancelled" && b.start > now - 7 * 86_400_000).length;
    return `За неделю ${count} заездов.`;
  }
  if (text.includes("денег") || text.includes("получен") || text.includes("выручк")) {
    const sum = bookings.reduce((total, b) => total + b.paid, 0);
    return `Получено ${sum} ₽. Возвраты учтены отрицательной суммой.`;
  }
  return "Спросите: «Что у меня завтра?», «Сколько машин было на неделе?» или «Сколько денег получено?».";
}

export function Owner() {
  const { studio, bookings, refetch } = useStudio();
  const [session, setSession] = useState(() => ownerSession(studio.slug));
  const [login, setLogin] = useState({ email: "", password: "" });
  const [loginError, setLoginError] = useState("");
  const [tab, setTab] = useState<"today" | "week" | "settings" | "assistant">("today");
  const [draft, setDraft] = useState<Studio>(studio);
  const [notice, setNotice] = useState("");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");

  const stats = useMemo(() => {
    const today = bookings.filter((b) => localDate(b.start, studio.timezone) === localDate(Date.now(), studio.timezone) && b.status !== "cancelled");
    const week = bookings.filter((b) => b.status !== "cancelled" && b.start > Date.now() - 7 * 86_400_000);
    const completed = week.filter((b) => b.status === "ready");
    return { today, week, revenue: week.reduce((sum, b) => sum + b.paid, 0), completed: completed.length };
  }, [bookings, studio.timezone]);

  if (!session) {
    return (
      <section className="section owner-login">
        <div className="panel">
          <h1>Кабинет владельца</h1>
          <p className="micro">Демо-режим на GitHub Pages: проверка прав идёт только в браузере, без сервера. Не используйте реальные данные клиентов.</p>
          <form onSubmit={(event) => {
            event.preventDefault();
            const parsed = loginSchema.safeParse(login);
            if (!parsed.success) return setLoginError("Проверьте email и пароль");
            if (parsed.data.email !== studio.owner.email || parsed.data.password !== studio.owner.password) return setLoginError("Неверные данные");
            setOwnerSession(studio.slug, parsed.data.email);
            setSession({ email: parsed.data.email });
            setDraft(studio);
            setLoginError("");
          }}>
            <label className="field"><span>Email</span><input type="email" value={login.email} onChange={(e) => setLogin({ ...login, email: e.target.value })} /></label>
            <label className="field"><span>Пароль</span><input type="password" value={login.password} onChange={(e) => setLogin({ ...login, password: e.target.value })} /></label>
            {loginError && <p className="error-text">{loginError}</p>}
            <button className="btn primary wide" type="submit">Войти</button>
          </form>
        </div>
      </section>
    );
  }

  const shown = tab === "today" ? stats.today : stats.week;

  function commitStudio(next: Studio) {
    setDraft(next);
    saveStudioOverride(studio.slug, next);
    setNotice("Изменения сохранены в этом браузере. Скачайте JSON и передайте его разработчику для публикации.");
  }

  function addManual() {
    const service = studio.services[0];
    const start = Date.now() + 3_600_000;
    const result = createBooking(studio.slug, {
      requestId: crypto.randomUUID(),
      serviceId: service.id,
      start,
      name: "Ручная запись",
      phone: "+7 900 0000000",
      car: "Авто не указано",
    });
    if (result.booking) refetch();
    else setNotice(result.error ?? "Не удалось добавить запись");
  }

  function exportConfig() {
    const blob = new Blob([JSON.stringify(draft, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${studio.slug}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function importConfig(file: File) {
    try {
      const parsed = await file.text();
      const next = JSON.parse(parsed) as Studio;
      commitStudio(next);
    } catch {
      setNotice("Не удалось прочитать JSON");
    }
  }

  return (
    <section className="section owner">
      <div className="owner-head">
        <div><span className="eyebrow">Кабинет · демонстрация</span><h1>{studio.name}</h1></div>
        <button className="btn ghost small" type="button" onClick={() => { clearOwnerSession(studio.slug); setSession(null); }}>Выйти</button>
      </div>
      <p className="micro">Данные хранятся в этом браузере. Серверной проверки прав и реальных оплат на GitHub Pages нет.</p>

      <div className="tabs">
        {(["today", "week", "settings", "assistant"] as const).map((item) => (
          <button key={item} type="button" className={tab === item ? "active" : ""} onClick={() => setTab(item)}>
            {item === "today" ? "Записи на день" : item === "week" ? "Неделя" : item === "settings" ? "Настройки" : "Помощник"}
          </button>
        ))}
      </div>

      {notice && <p className="panel notice-text">{notice}</p>}

      {(tab === "today" || tab === "week") && (
        <>
          <div className="stats">
            <div className="panel"><strong>{stats.today.length}</strong><span>заездов сегодня</span></div>
            <div className="panel"><strong>{stats.completed}</strong><span>завершено за неделю</span></div>
            <div className="panel"><strong>{stats.revenue} ₽</strong><span>получено за неделю</span></div>
          </div>
          <button className="btn primary" type="button" onClick={addManual}><Plus size={18} /> Добавить запись вручную</button>
          <div className="booking-list">
            {shown.map((booking) => (
              <article className="panel booking-row" key={booking.id}>
                <div>
                  <h3>{studio.services.find((s) => s.id === booking.serviceId)?.name}</h3>
                  <p>{formatSlot(studio, booking.start)} · бокс {booking.box} · {booking.name}</p>
                  <p className="micro">{booking.car} · {booking.phone}</p>
                  <p className="micro">{booking.status} · оплачено {booking.paid} ₽</p>
                </div>
                <div className="row-actions compact">
                  <button className="btn ghost small" type="button" onClick={() => { updateBooking(studio.slug, booking.id, { status: "accepted" }); refetch(); }}><Check size={16} /> Принята</button>
                  <button className="btn ghost small" type="button" onClick={() => { updateBooking(studio.slug, booking.id, { status: "ready" }); refetch(); }}>Готова</button>
                  <button className="btn ghost small" type="button" onClick={() => { updateBooking(studio.slug, booking.id, { paid: booking.paid + (studio.services.find((s) => s.id === booking.serviceId)?.price ?? 0) }); refetch(); }}><Money size={16} /> Оплата</button>
                  <button className="btn ghost small" type="button" onClick={() => { updateBooking(studio.slug, booking.id, { paid: Math.max(0, booking.paid - 1000) }); refetch(); }}>Возврат 1000</button>
                  <button className="btn ghost small" type="button" onClick={() => {
                    const value = window.prompt("Новое время записи (ISO)", new Date(booking.start).toISOString());
                    if (value && !Number.isNaN(Date.parse(value))) { updateBooking(studio.slug, booking.id, { start: Date.parse(value) }); refetch(); }
                  }}>Перенести</button>
                  <button className="btn danger small" type="button" onClick={() => { updateBooking(studio.slug, booking.id, { status: "cancelled" }); refetch(); }}><Trash size={16} /> Отменить</button>
                </div>
              </article>
            ))}
            {shown.length === 0 && <div className="panel empty">Записей нет.</div>}
          </div>
        </>
      )}

      {tab === "settings" && (
        <div className="settings-grid">
          <div className="panel">
            <h2>Основное</h2>
            {(["name", "tagline", "description", "address", "phone", "email", "timezone"] as const).map((field) => (
              <label className="field" key={field}>
                <span>{field}</span>
                <input value={String(draft[field])} onChange={(e) => setDraft({ ...draft, [field]: e.target.value })} />
              </label>
            ))}
            <label className="field"><span>Боксы</span><input type="number" min={1} value={draft.boxes} onChange={(e) => setDraft({ ...draft, boxes: Number(e.target.value) })} /></label>
            <label className="field"><span>Подготовка между машинами, мин</span><input type="number" min={0} value={draft.prepMinutes} onChange={(e) => setDraft({ ...draft, prepMinutes: Number(e.target.value) })} /></label>
            <label className="field"><span>Отмена за, ч</span><input type="number" min={0} value={draft.cancellationHours} onChange={(e) => setDraft({ ...draft, cancellationHours: Number(e.target.value) })} /></label>
            <label className="field"><span>Главное фото</span><input value={draft.heroPhoto} onChange={(e) => setDraft({ ...draft, heroPhoto: e.target.value })} /></label>
            <label className="field"><span>Логотип</span><input value={draft.logo} onChange={(e) => setDraft({ ...draft, logo: e.target.value })} /></label>
          </div>

          <div className="panel">
            <h2>Услуги</h2>
            {draft.services.map((service, index) => (
              <div className="settings-row" key={service.id}>
                <input aria-label="Название услуги" value={service.name} onChange={(e) => {
                  const services = [...draft.services]; services[index] = { ...service, name: e.target.value }; setDraft({ ...draft, services });
                }} />
                <input aria-label="Цена" type="number" value={service.price} onChange={(e) => {
                  const services = [...draft.services]; services[index] = { ...service, price: Number(e.target.value) }; setDraft({ ...draft, services });
                }} />
                <input aria-label="Минуты" type="number" value={service.durationMinutes} onChange={(e) => {
                  const services = [...draft.services]; services[index] = { ...service, durationMinutes: Number(e.target.value) }; setDraft({ ...draft, services });
                }} />
              </div>
            ))}
            <button className="btn ghost small" type="button" onClick={() => setDraft({ ...draft, services: [...draft.services, { id: `s${Date.now()}`, name: "Новая услуга", description: "", price: 1000, durationMinutes: 60 }] })}><Plus size={16} /> Добавить услугу</button>

            <h2>Работы</h2>
            {draft.gallery.map((item, index) => (
              <div className="settings-row" key={item.id}>
                <input aria-label="Фото" value={item.photo} onChange={(e) => {
                  const gallery = [...draft.gallery]; gallery[index] = { ...item, photo: e.target.value }; setDraft({ ...draft, gallery });
                }} />
                <input aria-label="Подпись" value={item.caption} onChange={(e) => {
                  const gallery = [...draft.gallery]; gallery[index] = { ...item, caption: e.target.value }; setDraft({ ...draft, gallery });
                }} />
                <button className="btn danger small" type="button" onClick={() => setDraft({ ...draft, gallery: draft.gallery.filter((_, i) => i !== index) })}><Trash size={16} /></button>
              </div>
            ))}
            <button className="btn ghost small" type="button" onClick={() => setDraft({ ...draft, gallery: [...draft.gallery, { id: `g${Date.now()}`, photo: "g-new.svg", caption: "Новая работа" }] })}><Plus size={16} /> Добавить работу</button>

            <h2>Карточки на главной</h2>
            {draft.infoCards.map((card, index) => (
              <div className="settings-row" key={index}>
                <input aria-label="Заголовок" value={card.title} onChange={(e) => {
                  const infoCards = [...draft.infoCards]; infoCards[index] = { ...card, title: e.target.value }; setDraft({ ...draft, infoCards });
                }} />
                <input aria-label="Текст" value={card.text} onChange={(e) => {
                  const infoCards = [...draft.infoCards]; infoCards[index] = { ...card, text: e.target.value }; setDraft({ ...draft, infoCards });
                }} />
              </div>
            ))}
          </div>

          <div className="panel">
            <h2>График</h2>
            {draft.workingHours.map((hour, index) => (
              <div className="settings-row" key={hour.day}>
                <span>День {hour.day}</span>
                <input aria-label="Открытие" value={hour.open} onChange={(e) => {
                  const workingHours = [...draft.workingHours]; workingHours[index] = { ...hour, open: e.target.value }; setDraft({ ...draft, workingHours });
                }} />
                <input aria-label="Закрытие" value={hour.close} onChange={(e) => {
                  const workingHours = [...draft.workingHours]; workingHours[index] = { ...hour, close: e.target.value }; setDraft({ ...draft, workingHours });
                }} />
                <button className="btn danger small" type="button" onClick={() => setDraft({ ...draft, workingHours: draft.workingHours.filter((_, i) => i !== index) })}><Trash size={16} /></button>
              </div>
            ))}
            <button className="btn ghost small" type="button" onClick={() => setDraft({ ...draft, workingHours: [...draft.workingHours, { day: 1, open: "10:00", close: "20:00" }] })}><Plus size={16} /> Добавить день</button>
            <p className="micro">Пустой день в графике = выходной.</p>

            <div className="row-actions">
              <button className="btn primary" type="button" onClick={() => commitStudio(draft)}>Сохранить</button>
              <button className="btn ghost" type="button" onClick={exportConfig}><Download size={18} /> Скачать JSON</button>
              <label className="btn ghost file-label"><UploadSimple size={18} /> Загрузить JSON<input type="file" accept="application/json" hidden onChange={(e) => { const file = e.target.files?.[0]; if (file) void importConfig(file); }} /></label>
              <button className="btn danger" type="button" onClick={() => { saveBookings(studio.slug, bookings.map((b) => b)); setNotice("Записи сохранены"); }}>Сохранить записи</button>
            </div>
          </div>
        </div>
      )}

      {tab === "assistant" && (
        <div className="panel">
          <h2><ChatCircle size={20} /> Помощник владельца</h2>
          <div className="assistant-examples">
            {["Что у меня завтра?", "Сколько машин было на неделе?", "Сколько денег получено?"].map((example) => (
              <button className="chip" type="button" key={example} onClick={() => setAnswer(ownerAnswer(studio, bookings, example))}>{example}</button>
            ))}
          </div>
          <form className="assistant-form" onSubmit={(e) => { e.preventDefault(); setAnswer(ownerAnswer(studio, bookings, question)); }}>
            <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Задайте вопрос по записям" />
            <button type="submit" aria-label="Спросить"><ChatCircle size={20} /></button>
          </form>
          {answer && <p className="panel notice-text">{answer}</p>}
          <p className="micro">Ответы считаются из записей этого браузера. Помощник не меняет данные.</p>
        </div>
      )}
    </section>
  );
}
