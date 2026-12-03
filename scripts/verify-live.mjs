import { chromium, webkit } from "@playwright/test";

const base = "https://vacpit.github.io/studio-pwa";
const pageUrl = `${base}/s/demo-detailing/`;
const results = [];

function tomorrow() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

async function check(name, fn) {
  try {
    await fn();
    results.push(`OK  ${name}`);
  } catch (error) {
    results.push(`FAIL ${name}: ${error.message}`);
  }
}

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await context.newPage();

await check("загрузка страницы и заголовок", async () => {
  await page.goto(pageUrl, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "Гараж 69" }).waitFor();
});

await check("вторая студия открывается отдельно", async () => {
  const second = await context.newPage();
  await second.goto(`${base}/s/demo-autoservice/`, { waitUntil: "networkidle" });
  await second.getByRole("heading", { name: "Автосервис Драйв" }).waitFor();
  if (await second.getByText("Гараж 69").count()) throw new Error("видна первая студия");
  await second.close();
});

await check("заголовок и кнопка записи лежат на hero-фото", async () => {
  const hero = await page.evaluate(() => {
    const media = document.querySelector(".hero-media");
    const content = document.querySelector(".hero-content");
    const cta = document.querySelector(".glass-cta");
    if (!media || !content || !cta) return null;
    const mediaRect = media.getBoundingClientRect();
    const contentRect = content.getBoundingClientRect();
    const ctaRect = cta.getBoundingClientRect();
    const navRect = document.querySelector(".bottom-nav")!.getBoundingClientRect();
    return {
      contentInside: contentRect.top >= mediaRect.top && contentRect.bottom <= mediaRect.bottom + 1,
      ctaInside: ctaRect.top >= mediaRect.top && ctaRect.bottom <= mediaRect.bottom + 1,
      ctaClearOfNav: ctaRect.bottom <= navRect.top,
    };
  });
  if (!hero) throw new Error("hero не найден");
  if (!hero.contentInside || !hero.ctaInside || !hero.ctaClearOfNav) throw new Error(JSON.stringify(hero));
});

await check("нет горизонтального скролла ( desktop )", async () => {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (overflow > 1) throw new Error(`overflow=${overflow}`);
});

await check("PWA-манифест подключён", async () => {
  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  if (!href?.includes("/tenants/demo-detailing/manifest.webmanifest")) throw new Error(`href=${href}`);
});

await check("фото студии загружаются", async () => {
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += window.innerHeight) {
      window.scrollTo(0, y);
      await new Promise((resolve) => setTimeout(resolve, 120));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(300);
  const broken = await page.evaluate(() =>
    [...document.querySelectorAll("img")].filter((img) => !img.complete || img.naturalWidth === 0).map((img) => img.src),
  );
  if (broken.length) throw new Error(broken.join(", "));
});

await check("service worker зарегистрирован", async () => {
  await page.waitForTimeout(1500);
  const count = await page.evaluate(() => navigator.serviceWorker.getRegistrations().then((r) => r.length));
  if (!count) throw new Error("регистраций нет");
});

await check("запись клиента на живом сайте", async () => {
  await page.getByRole("link", { name: /Записаться/ }).first().click();
  await page.locator('input[type="date"]').fill(tomorrow());
  await page.locator(".slot:not([disabled])").first().click();
  await page.locator('label:has-text("Имя") input').fill("Иван");
  await page.locator('label:has-text("Телефон") input').fill("+7 900 999-88-77");
  await page.locator('label:has-text("Автомобиль") input').fill("Live Check Car");
  await page.getByRole("button", { name: "Подтвердить запись" }).click();
  await page.getByRole("heading", { name: "Запись подтверждена" }).waitFor();
});

await check("владелец видит живую запись", async () => {
  await page.getByRole("link", { name: /Кабинет/ }).click();
  await page.locator('label:has-text("Email") input').fill("owner@garage69.example");
  await page.locator('label:has-text("Пароль") input').fill("demo1234");
  await page.getByRole("button", { name: "Войти" }).click();
  await page.getByRole("button", { name: "Неделя" }).click();
  await page.getByText(/Live Check Car/).waitFor();
});

await browser.close();

const mobile = await webkit.launch();
const mobilePage = await mobile.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
await check("iPhone/WebKit: заголовок и стеклянная навигация", async () => {
  await mobilePage.goto(pageUrl, { waitUntil: "networkidle" });
  await mobilePage.getByRole("heading", { name: "Гараж 69" }).waitFor();
  await mobilePage.waitForTimeout(2500);
  const glass = await mobilePage.evaluate(() => {
    const pane = document.querySelector(".nav-glass");
    if (!pane) return { blur: "", background: "" };
    const style = getComputedStyle(pane);
    return {
      blur: style.webkitBackdropFilter || style.backdropFilter,
      background: style.backgroundColor,
    };
  });
  if (glass.blur && !glass.blur.includes("blur")) throw new Error(`glass=${JSON.stringify(glass)}`);
  if (!glass.blur) throw new Error(`glass=${JSON.stringify(glass)}`);
  if (glass.background === "rgba(0, 0, 0, 0)") throw new Error(`glass=${JSON.stringify(glass)}`);
  const overflow = await mobilePage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (overflow > 1) throw new Error(`overflow=${overflow}`);
});
await mobile.close();

console.log(results.join("\n"));
if (results.some((line) => line.startsWith("FAIL"))) process.exit(1);
