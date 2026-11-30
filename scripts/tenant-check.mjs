import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { studioSchema } from "../src/lib/schema.ts";

const root = resolve(import.meta.dirname, "..");
const tenantsDir = join(root, "tenants");
const only = process.argv[2];
const slugs = only
  ? [only]
  : readdirSync(tenantsDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && existsSync(join(tenantsDir, entry.name, "studio.json")))
      .map((entry) => entry.name)
      .sort();

let failed = 0;
for (const slug of slugs) {
  const folder = join(tenantsDir, slug);
  const jsonPath = join(folder, "studio.json");
  const problems = [];
  if (!existsSync(jsonPath)) {
    console.error(`${slug}: нет studio.json`);
    failed += 1;
    continue;
  }

  let studio;
  try {
    studio = studioSchema.parse(JSON.parse(readFileSync(jsonPath, "utf8")));
  } catch (error) {
    const issues = error?.issues?.map((issue) => `${issue.path.join(".")}: ${issue.message}`) ?? [error.message];
    console.error(`${slug}: некорректный studio.json — ${issues.join("; ")}`);
    failed += 1;
    continue;
  }

  if (studio.slug !== slug) problems.push(`slug в файле (${studio.slug}) не совпадает с папкой`);
  const files = [
    studio.heroPhoto,
    studio.logo,
    ...studio.gallery.map((item) => item.photo),
  ];
  for (const file of files) {
    if (!existsSync(join(folder, "photos", file))) problems.push(`нет фото: ${file}`);
  }
  const serviceIds = studio.services.map((item) => item.id);
  if (new Set(serviceIds).size !== serviceIds.length) problems.push("повторяются id услуг");
  const days = studio.workingHours.map((item) => item.day);
  if (new Set(days).size !== days.length) problems.push("повторяются дни недели в графике");
  try {
    new Intl.DateTimeFormat("ru-RU", { timeZone: studio.timezone });
  } catch {
    problems.push(`неизвестный часовой пояс: ${studio.timezone}`);
  }
  if (studio.owner.email === studio.email) problems.push("email владельца совпадает с публичным email");

  if (problems.length) {
    failed += 1;
    console.error(`${slug}: ${problems.join("; ")}`);
  } else {
    console.log(
      `${slug}: OK (${studio.status}, услуг ${studio.services.length}, работ ${studio.gallery.length}, боксов ${studio.boxes})`,
    );
  }
}

if (failed) {
  console.error(`Проверка не пройдена: ${failed} студий с ошибками`);
  process.exit(1);
}
console.log("Все студии прошли проверку.");
