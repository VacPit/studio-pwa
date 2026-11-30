import { cpSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const dist = join(root, "dist");
const index = join(dist, "index.html");
const tenantsDir = join(root, "tenants");

if (!existsSync(index)) {
  console.error("Нет dist/index.html — сначала vite build");
  process.exit(1);
}

const routes = ["", "services", "booking", "my", "owner"];
const slugs = readdirSync(tenantsDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && existsSync(join(tenantsDir, entry.name, "studio.json")))
  .map((entry) => entry.name);

let count = 0;
for (const slug of slugs) {
  for (const route of routes) {
    const folder = join(dist, "s", slug, ...(route ? route.split("/") : []));
    mkdirSync(folder, { recursive: true });
    cpSync(index, join(folder, "index.html"));
  }
  count += routes.length;
}
console.log(`Прямые ссылки GitHub Pages: ${count} (${slugs.length} студий)`);
