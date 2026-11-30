import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { studioSchema } from "../src/lib/schema.ts";

const root = resolve(import.meta.dirname, "..");
const slug = process.argv[2];
const site = process.argv[3] ?? "https://vacpit.github.io/studio-pwa";
if (!slug) {
  console.error("Использование: pnpm tenant:verify <slug> [https://example/studio-pwa]");
  process.exit(1);
}

const jsonPath = join(root, "tenants", slug, "studio.json");
if (!existsSync(jsonPath)) {
  console.error(`Студия ${slug} не найдена`);
  process.exit(1);
}
const studio = studioSchema.parse(JSON.parse(readFileSync(jsonPath, "utf8")));
const problems = [];

async function check(label, url, predicate) {
  try {
    const response = await fetch(url, { redirect: "follow" });
    const body = await response.text();
    if (response.status !== 200) problems.push(`${label}: HTTP ${response.status}`);
    else if (predicate && !predicate(body)) problems.push(`${label}: неожиданное содержимое`);
    else console.log(`${label}: HTTP 200 (${body.length} байт)`);
  } catch (error) {
    problems.push(`${label}: ${error.message}`);
  }
}

const pageUrl = `${site}/s/${slug}/`;
const manifestUrl = `${site}/tenants/${slug}/manifest.webmanifest`;
await check("Страница", pageUrl, (html) => html.includes('<div id="root"'));
await check("Манифест", manifestUrl, (text) => {
  const manifest = JSON.parse(text);
  return manifest.name.includes(studio.name) && manifest.start_url === `/studio-pwa/s/${slug}/`;
});
await check("Иконка 192", `${site}/tenants/${slug}/photos/icon-192.png`);
await check("Иконка 512", `${site}/tenants/${slug}/photos/icon-512.png`);
await check("Service worker", `${site}/sw.js`);

if (problems.length) {
  console.error(`Проверка ссылки не пройдена:\n- ${problems.join("\n- ")}`);
  process.exit(1);
}
console.log(`Ссылка работает: ${pageUrl}`);
