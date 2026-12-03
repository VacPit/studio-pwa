import { useEffect, useMemo } from "react";
import { CalendarCheck, House, SignOut, Sparkle } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { NavLink, Outlet, useParams } from "react-router-dom";
import { StudioContext } from "./context";
import { LiquidGlass } from "./components/LiquidGlass";
import { assetUrl } from "./lib/config";
import { readBookings, effectiveStudio } from "./lib/store";
import { NotFound } from "./pages/NotFound";

function useTenantManifest(slug: string, studioName: string): void {
  useEffect(() => {
    const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]') ?? document.createElement("link");
    link.rel = "manifest";
    link.href = `${import.meta.env.BASE_URL}tenants/${slug}/manifest.webmanifest`;
    if (!link.parentElement) document.head.appendChild(link);

    const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]') ?? document.createElement("link");
    icon.rel = "icon";
    icon.type = "image/svg+xml";
    icon.href = assetUrl(slug, "logo.svg");
    if (!icon.parentElement) document.head.appendChild(icon);

    const apple = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]') ?? document.createElement("link");
    apple.rel = "apple-touch-icon";
    apple.href = assetUrl(slug, "photos/apple-touch-icon.png");
    if (!apple.parentElement) document.head.appendChild(apple);

    document.title = `${studioName} — запись в студию`;
  }, [slug, studioName]);
}

export function App() {
  const { slug = "" } = useParams();
  const studio = useMemo(() => effectiveStudio(slug), [slug]);
  const bookingsQuery = useQuery({
    queryKey: ["bookings", slug],
    queryFn: () => readBookings(slug),
    enabled: Boolean(studio),
    refetchInterval: 5_000,
  });

  useTenantManifest(slug, studio?.name ?? "Студия");

  if (!studio) return <NotFound />;

  const value = {
    slug,
    studio,
    bookings: bookingsQuery.data ?? [],
    refetch: () => void bookingsQuery.refetch(),
  };

  return (
    <StudioContext.Provider value={value}>
      <div className="app-shell">
        <LiquidGlass />
        <header className="topbar">
          <NavLink to={`/s/${slug}`} className="brand">
            <img src={assetUrl(slug, studio.logo)} alt="" className="brand-logo" />
            <span>{studio.name}</span>
          </NavLink>
          <div className="topbar-right">
            {studio.status === "sample" && <span className="sample-badge">Образец</span>}
            <NavLink to={`/s/${slug}/owner`} className="owner-link" aria-label="Кабинет владельца">
              <SignOut size={18} weight="duotone" /> Кабинет
            </NavLink>
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>

        <nav className="bottom-nav" aria-label="Основная навигация">
          <div className="nav-glass" aria-hidden="true" />
          <div className="nav-glass__inner">
            <NavLink to={`/s/${slug}`} end className={({ isActive }) => (isActive ? "active" : "")}>
              <House size={22} weight="duotone" /><span>Главная</span>
            </NavLink>
            <NavLink to={`/s/${slug}/services`} className={({ isActive }) => (isActive ? "active" : "")}>
              <Sparkle size={22} weight="duotone" /><span>Услуги</span>
            </NavLink>
            <NavLink to={`/s/${slug}/my`} className={({ isActive }) => (isActive ? "active" : "")}>
              <CalendarCheck size={22} weight="duotone" /><span>Моя запись</span>
            </NavLink>
          </div>
        </nav>
      </div>
    </StudioContext.Provider>
  );
}
