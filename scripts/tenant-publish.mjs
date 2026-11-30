import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { studioSchema } from "../src/lib/schema.ts";

const root = resolve(import.meta.dirname, "..");
const slug = process.argv[2];
if (!slug) {
  console.error("Использование: pnpm tenant:publish <slug>");
  process.exit(1);
}

const jsonPath = join(root, "tenants", slug, "studio.json");
if (!existsSync(jsonPath)) {
  console.error(`Студия ${slug} не найдена`);
  process.exit(1);
}

const pnpm = process.platform === "win32" ? "pnpm.cmd" : "pnpm";
function run(args) {
  const result = spawnSync(pnpm, args, { cwd: root, stdio: "inherit", shell: process.platform === "win32" });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run(["tenant:check", slug]);

const studio = studioSchema.parse(JSON.parse(readFileSync(jsonPath, "utf8")));
if (studio.status !== "live") {
  writeFileSync(jsonPath, `${JSON.stringify({ ...studio, status: "live" }, null, 2)}\n`);
  console.log(`${slug}: статус изменён на live`);
}

run(["build"]);
run(["deploy"]);

console.log(`Готово: https://vacpit.github.io/studio-pwa/s/${slug}/`);
console.log(`Проверьте: pnpm tenant:verify ${slug}`);
