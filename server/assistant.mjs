import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import OpenAI from "openai";
import { z } from "zod";
import { bookingSchema, studioSchema } from "../src/lib/schema.ts";
import { formatSlot, getAvailableSlots, localDate, nextAvailableDate } from "../src/lib/slots.ts";

const root = resolve(import.meta.dirname, "..");
const port = Number(process.env.PORT ?? 8787);
const baseUrl = process.env.ASSISTANT_BASE_URL ?? "https://llm.api.cloud.yandex.net/v1";
const apiKey = process.env.ASSISTANT_API_KEY ?? "";
const model = process.env.ASSISTANT_MODEL ?? "yandexgpt/latest";
const folderId = process.env.ASSISTANT_FOLDER_ID ?? "";
const sharedKey = process.env.ASSISTANT_SHARED_KEY ?? "";
const maxTokens = Number(process.env.ASSISTANT_MAX_TOKENS ?? 300);
const ipLimit = Number(process.env.ASSISTANT_IP_LIMIT ?? 8);
const dayLimit = Number(process.env.ASSISTANT_DAY_LIMIT ?? 100);

const requestSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  question: z.string().min(1).max(500),
  kind: z.enum(["client", "owner"]).default("client"),
});
const answerSchema = z.object({ answer: z.string().min(1) });

const hits = new Map();
let dayRequests = 0;
let dayStarted = Date.now();

function limited(ip) {
  const now = Date.now();
  if (now - dayStarted > 86_400_000) {
    dayStarted = now;
    dayRequests = 0;
    hits.clear();
  }
  if (dayRequests >= dayLimit) return true;
  const recent = (hits.get(ip) ?? []).filter((time) => time > now - 60_000);
  if (recent.length >= ipLimit) return true;
  recent.push(now);
  hits.set(ip, recent);
  dayRequests += 1;
  return false;
}

function readStudio(slug) {
  const path = join(root, "tenants", slug, "studio.json");
  if (!existsSync(path)) return null;
  return studioSchema.parse(JSON.parse(readFileSync(path, "utf8")));
}

function readBookings(slug) {
  const path = join(root, "data", "bookings", `${slug}.json`);
  if (!existsSync(path)) return [];
  const raw = JSON.parse(readFileSync(path, "utf8"));
  return Array.isArray(raw) ? raw.map((item) => bookingSchema.parse(item)) : [];
}

function clientFacts(studio, bookings) {
  const today = localDate(Date.now(), studio.timezone);
  const windows = studio.services.map((service) => {
    let date = today;
    let slots = getAvailableSlots(studio, bookings, service, date).filter((slot) => slot.available);
    if (!slots.length) {
      const next = nextAvailableDate(studio, bookings, service, today);
      if (next) {
        date = next;
        slots = getAvailableSlots(studio, bookings, service, date).filter((slot) => slot.available);
      }
    }
    return {
      name: service.name,
      price: service.price,
      durationMinutes: service.durationMinutes,
      nearest: slots.length ? `${formatSlot(studio, slots[0].start)} (${date})` : "нет свободных окон в ближайшие 60 дней",
    };
  });
  return {
    studio: studio.name,
    address: studio.address,
    phone: studio.phone,
    timezone: studio.timezone,
    hours: studio.workingHours,
    cancellationHours: studio.cancellationHours,
    mapUrl: studio.mapUrl,
    services: windows,
  };
}

function ownerFacts(studio, bookings) {
  const now = Date.now();
  const active = bookings.filter((item) => item.status !== "cancelled");
  const week = active.filter((item) => item.start > now - 7 * 86_400_000);
  return {
    studio: studio.name,
    today: active
      .filter((item) => localDate(item.start, studio.timezone) === localDate(now, studio.timezone))
      .map((item) => ({ service: item.serviceId, start: formatSlot(studio, item.start), status: item.status })),
    weekArrivals: week.length,
    completed: week.filter((item) => item.status === "ready").length,
    revenue: week.reduce((sum, item) => sum + item.paid, 0),
  };
}

const server = createServer(async (req, res) => {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  if (req.url === "/health") {
    res.writeHead(200);
    res.end(JSON.stringify({ ok: true, model, configured: Boolean(apiKey) }));
    return;
  }
  if (req.method !== "POST" || req.url !== "/assistant") {
    res.writeHead(404);
    res.end(JSON.stringify({ error: "not found" }));
    return;
  }
  if (!apiKey) {
    res.writeHead(503);
    res.end(JSON.stringify({ error: "Ассистент не настроен: задайте ASSISTANT_API_KEY" }));
    return;
  }
  if (limited(req.socket.remoteAddress ?? "unknown")) {
    res.writeHead(429);
    res.end(JSON.stringify({ error: "Лимит обращений исчерпан" }));
    return;
  }

  try {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const parsed = requestSchema.safeParse(JSON.parse(Buffer.concat(chunks).toString("utf8")));
    if (!parsed.success) {
      res.writeHead(400);
      res.end(JSON.stringify({ error: "Некорректный запрос" }));
      return;
    }
    const { slug, question, kind } = parsed.data;
    if (kind === "owner" && (!sharedKey || req.headers["x-assistant-key"] !== sharedKey)) {
      res.writeHead(401);
      res.end(JSON.stringify({ error: "Нет доступа к данным владельца" }));
      return;
    }

    const studio = readStudio(slug);
    if (!studio) {
      res.writeHead(404);
      res.end(JSON.stringify({ error: "Студия не найдена" }));
      return;
    }
    const bookings = readBookings(slug);
    const facts = kind === "owner" ? ownerFacts(studio, bookings) : clientFacts(studio, bookings);
    const system = [
      "Ты помощник студии. Отвечай кратко, на русском, только по приведённым фактам.",
      "Не выдумывай услуги, цены, записи и свободное время. Если фактов не хватает, задай уточняющий вопрос.",
      "Не сообщай данные других клиентов и не меняй данные.",
      "Верни строго JSON вида {\"answer\":\"...\"}.",
      `Факты: ${JSON.stringify(facts)}`,
    ].join("\n");

    const client = new OpenAI({ apiKey, baseURL: baseUrl, defaultHeaders: folderId ? { "x-folder-id": folderId } : {} });
    const completion = await client.chat.completions.create({
      model,
      temperature: 0,
      max_tokens: maxTokens,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: question },
      ],
    });
    const content = completion.choices[0]?.message?.content ?? "";
    const answer = answerSchema.parse(JSON.parse(content)).answer;
    res.writeHead(200);
    res.end(JSON.stringify({ answer, source: "server" }));
  } catch (error) {
    console.error("[assistant]", error);
    res.writeHead(500);
    res.end(JSON.stringify({ error: "Помощник временно недоступен" }));
  }
});

server.listen(port, () => console.log(`Ассистент: http://localhost:${port}/assistant (${model})`));
