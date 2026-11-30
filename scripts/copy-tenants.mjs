import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { writeTenantIcons } from "./make-icons.mjs";

const root = resolve(import.meta.dirname, "..");
const tenantsDir = join(root, "tenants");
const generatedDir = join(root, "src", "generated");
const publicTenants = join(root, "public", "tenants");
const base = "/studio-pwa/";

mkdirSync(generatedDir, { recursive: true });
rmSync(publicTenants, { recursive: true, force: true });
mkdirSync(publicTenants, { recursive: true });

const slugs = readdirSync(tenantsDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && existsSync(join(tenantsDir, entry.name, "studio.json")))
  .map((entry) => entry.name)
  .sort();

const imports = [];
const exports = [];
for (const slug of slugs) {
  const variable = slug.replace(/[^a-zA-Z0-9]/g, "_");
  const jsonPath = join(tenantsDir, slug, "studio.json");
  const raw = readFileSync(jsonPath, "utf8");
  const config = JSON.parse(raw);
  writeFileSync(join(generatedDir, `${variable}.json`), raw);
  imports.push(`import ${variable} from "./${variable}.json";`);
  exports.push(`  "${slug}": ${variable},`);

  const photos = join(tenantsDir, slug, "photos");
  writeTenantIcons(photos);
  const target = join(publicTenants, slug);
  mkdirSync(target, { recursive: true });
  if (existsSync(photos)) cpSync(photos, join(target, "photos"), { recursive: true });

  const manifest = {
    name: `${config.name} — запись в студию`,
    short_name: config.name,
    description: config.tagline,
    lang: "ru",
    start_url: `${base}s/${slug}/`,
    scope: `${base}s/${slug}/`,
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#080A0F",
    theme_color: "#080A0F",
    icons: [
      { src: "photos/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "photos/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" },
    ],
  };
  writeFileSync(join(target, "manifest.webmanifest"), `${JSON.stringify(manifest, null, 2)}\n`);
}

writeFileSync(
  join(generatedDir, "index.ts"),
  `${imports.join("\n")}\n\nexport default {\n${exports.join("\n")}\n};\n`,
  "utf8",
);

console.log(`Подготовлено студий: ${slugs.length} (${slugs.join(", ") || "нет"})`);
