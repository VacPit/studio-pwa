import { expect, test } from "@playwright/test";

function tomorrow(): string {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

test("клиент записывается, владелец видит запись", async ({ page }) => {
  await page.goto("/studio-pwa/s/demo-detailing/");
  await expect(page.getByRole("heading", { name: "Гараж 69" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Запись в студию" })).toBeVisible();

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
      ctaOnScreen: ctaRect.top >= 0 && ctaRect.bottom <= window.innerHeight,
      ctaClearOfNav: ctaRect.bottom <= navRect.top,
      heroHeight: Math.round(mediaRect.height),
    };
  });
  expect(hero).not.toBeNull();
  expect(hero!.contentInside).toBe(true);
  expect(hero!.ctaInside).toBe(true);
  expect(hero!.ctaOnScreen).toBe(true);
  expect(hero!.ctaClearOfNav).toBe(true);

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
  expect(broken).toEqual([]);

  await page.getByRole("link", { name: /Записаться/ }).first().click();
  await expect(page.getByRole("heading", { name: "Запись в студию" })).toBeVisible();

  await page.locator('input[type="date"]').fill(tomorrow());
  const slot = page.locator(".slot:not([disabled])").first();
  await expect(slot).toBeVisible();
  await slot.click();

  await page.locator('label:has-text("Имя") input').fill("Иван");
  await page.locator('label:has-text("Телефон") input').fill("+7 900 123-45-67");
  await page.locator('label:has-text("Автомобиль") input').fill("Kia Rio, 2020");
  await page.getByRole("button", { name: "Подтвердить запись" }).click();

  await expect(page.getByRole("heading", { name: "Запись подтверждена" })).toBeVisible();
  await expect(page.getByText(/Номер записи/)).toBeVisible();

  await page.getByRole("link", { name: /Кабинет/ }).click();
  await page.locator('label:has-text("Email") input').fill("owner@garage69.example");
  await page.locator('label:has-text("Пароль") input').fill("demo1234");
  await page.getByRole("button", { name: "Войти" }).click();
  await page.getByRole("button", { name: "Неделя" }).click();
  await expect(page.getByText(/Kia Rio, 2020/)).toBeVisible();
});

test("мобильная версия не перекрывает контент и уважает reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/studio-pwa/s/demo-detailing/");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);

  const nav = page.locator(".nav-glass");
  await expect(nav).toBeVisible();
  const glass = await page.evaluate(() => {
    const pane = document.querySelector(".nav-glass");
    if (!pane) return { blur: "", background: "" };
    const style = getComputedStyle(pane);
    return {
      blur: style.backdropFilter || style.webkitBackdropFilter || "",
      background: style.backgroundColor,
    };
  });
  expect(glass.blur).toContain("blur");
  expect(glass.background).not.toBe("rgba(0, 0, 0, 0)");
  expect(await page.evaluate(() => document.querySelectorAll("canvas").length)).toBe(0);

  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const lastVisible = await page.locator("section.assistant").isVisible();
  expect(lastVisible).toBe(true);
});
