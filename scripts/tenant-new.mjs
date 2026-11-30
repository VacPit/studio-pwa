import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { studioSchema } from "../src/lib/schema.ts";

const root = resolve(import.meta.dirname, "..");
const [slug, name, theme = "detailing"] = process.argv.slice(2);

if (!slug || !/^[a-z0-9-]+$/.test(slug) || !name) {
  console.error("Использование: pnpm tenant:new <slug> <Название студии> [detailing|autoservice]");
  process.exit(1);
}

const target = join(root, "tenants", slug);
if (existsSync(target)) {
  console.error(`Студия ${slug} уже существует`);
  process.exit(1);
}

const template = JSON.parse(readFileSync(join(root, "tenants", "demo-detailing", "studio.json"), "utf8"));
const studio = studioSchema.parse({
  ...template,
  slug,
  status: "sample",
  name,
  tagline: `${name} — запись онлайн`,
  theme: theme === "autoservice" ? "autoservice" : "detailing",
  owner: { email: `owner@${slug}.example`, password: "demo1234" },
  assistantEndpoint: "",
});

mkdirSync(join(target, "photos"), { recursive: true });
writeFileSync(join(target, "studio.json"), `${JSON.stringify(studio, null, 2)}\n`);
cpSync(join(root, "tenants", "demo-detailing", "photos"), join(target, "photos"), { recursive: true });

console.log(`Студия создана: tenants/${slug}/`);
console.log(`Статус: sample (образец). Проверьте: pnpm tenant:check ${slug}`);
console.log(`Ссылка после публикации: https://vacpit.github.io/studio-pwa/s/${slug}/`);
console.log("Замените фото в tenants/<slug>/photos/ на реальные и отредактируйте studio.json.");
