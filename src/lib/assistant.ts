import { z } from "zod";
import { formatSlot, formatWorkingHours, getAvailableSlots, nextAvailableDate } from "./slots";
import { localDate } from "./slots";
import type { Booking, Studio } from "./schema";

export const assistantExamples = [
  "Когда ближайшее окно?",
  "Сколько стоит полировка?",
  "Как найти студию?",
];

const answerSchema = z.object({ answer: z.string().min(1) });
const hits: number[] = [];

function rateLimited(): boolean {
  const now = Date.now();
  while (hits.length && hits[0] < now - 60_000) hits.shift();
  if (hits.length >= 8) return true;
  hits.push(now);
  return false;
}

function localAnswer(studio: Studio, bookings: Booking[], question: string): string {
  const text = question.toLowerCase().trim();
  const service = studio.services.find((item) => text.includes(item.name.toLowerCase().split(" ")[0]));

  if (text.includes("окно") || text.includes("свободн") || text.includes("запис")) {
    const target = service ?? studio.services[0];
    const today = localDate(Date.now(), studio.timezone);
    let date = today;
    let slots = getAvailableSlots(studio, bookings, target, date).filter((slot) => slot.available);
    if (!slots.length) {
      const next = nextAvailableDate(studio, bookings, target, today);
      if (!next) return "Ближайших окон не нашёл — уточните у администратора.";
      date = next;
      slots = getAvailableSlots(studio, bookings, target, date).filter((slot) => slot.available);
    }
    if (!slots.length) return "Ближайших окон не нашёл — уточните у администратора.";
    return `Ближайшее окно для «${target.name}»: ${formatSlot(studio, slots[0].start)}. Цена ${target.price} ₽, длительность ${target.durationMinutes} мин.`;
  }

  if (text.includes("стоим") || text.includes("цен") || text.includes("рубл")) {
    if (!service) return `Вот цены: ${studio.services.map((item) => `${item.name} — ${item.price} ₽`).join("; ")}. Какую услугу вас интересует?`;
    return `«${service.name}» стоит ${service.price} ₽, занимает ${service.durationMinutes} мин. Записаться можно без звонка.`;
  }

  if (text.includes("адрес") || text.includes("найти") || text.includes("где") || text.includes("час")) {
    const hours = formatWorkingHours(studio);
    return `Адрес: ${studio.address}. Телефон: ${studio.phone}. Часы работы: ${hours}.`;
  }

  if (text.includes("отмен")) {
    return `Запись можно отменить не позднее чем за ${studio.cancellationHours} ч — через раздел «Моя запись».`;
  }

  return `Уточните вопрос: ближайшее окно, цена услуги или адрес. Например: «Сколько стоит полировка?»`;
}

export async function askAssistant(
  studio: Studio,
  bookings: Booking[],
  question: string,
  signal?: AbortSignal,
): Promise<{ answer: string; source: "server" | "local" }> {
  if (rateLimited()) throw new Error("Слишком много вопросов. Подождите минуту.");
  if (studio.assistantEndpoint) {
    const response = await fetch(studio.assistantEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug: studio.slug, question }),
      signal,
    });
    if (!response.ok) throw new Error("Сервер помощника недоступен");
    const parsed = answerSchema.safeParse(await response.json());
    if (!parsed.success) throw new Error("Помощник вернул некорректный ответ");
    return { answer: parsed.data.answer, source: "server" };
  }
  return { answer: localAnswer(studio, bookings, question), source: "local" };
}
