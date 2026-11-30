import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const tenantsDir = join(root, "tenants");
const base = "https://vacpit.github.io/studio-pwa/s/";

const rows = readdirSync(tenantsDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && existsSync(join(tenantsDir, entry.name, "studio.json")))
  .map((entry) => {
    const config = JSON.parse(readFileSync(join(tenantsDir, entry.name, "studio.json"), "utf8"));
    return { slug: entry.name, status: config.status, name: config.name, url: `${base}${entry.name}/` };
  })
  .sort((a, b) => a.slug.localeCompare(b.slug));

if (!rows.length) {
  console.log("Студий нет. Создайте: pnpm tenant:new <slug> <Название>");
} else {
  console.table(rows);
}
