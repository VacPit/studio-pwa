import { studioSchema, type Studio } from "./schema";
import generated from "../generated/index";

export function assetUrl(slug: string, path: string): string {
  const base = import.meta.env.BASE_URL || "/";
  return `${base.replace(/\/$/, "")}/tenants/${slug}/photos/${path.replace(/^\.?\//, "")}`;
}

const files = generated as Record<string, unknown>;

export const studios: Studio[] = Object.values(files)
  .map((raw) => studioSchema.safeParse(raw))
  .filter((result) => {
    if (result.success) return true;
    console.warn("[studio-pwa] некорректный tenant:", result.error.issues[0]?.message);
    return false;
  })
  .map((result) => (result as { success: true; data: Studio }).data);

export function getStudio(slug: string | undefined): Studio | undefined {
  return studios.find((item) => item.slug === slug);
}

export function isLive(studio: Studio): boolean {
  return studio.status === "live";
}
