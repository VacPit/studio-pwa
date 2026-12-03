import { useEffect } from "react";
import { useLocation } from "react-router-dom";

export function LiquidGlass() {
  const { pathname } = useLocation();

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let disposed = false;
    const instances: Array<{ destroy: () => void }> = [];
    const timer = window.setTimeout(async () => {
      try {
        const { default: liquidGL } = await import("liquid-gl");
        if (disposed || !document.querySelector(".glass-cta__glass") || !document.querySelector(".nav-glass")) return;
        const common = {
          snapshot: "body",
          resolution: 1.5,
          refraction: 0.01,
          aberration: 0,
          bevelDepth: 0.06,
          bevelWidth: 0.12,
          frost: 0,
          shadow: false,
          specular: false,
          zIndex: 60,
          tint: "rgba(8, 10, 15, 0.18)",
        };
        instances.push(liquidGL({ ...common, target: ".glass-cta__glass", content: false }));
        instances.push(liquidGL({ ...common, target: ".nav-glass", content: false }));
      } catch (error) {
        console.warn("[liquid-gl] остаётся CSS-стекло:", error);
      }
    }, 400);

    return () => {
      disposed = true;
      window.clearTimeout(timer);
      instances.forEach((instance) => instance.destroy());
    };
  }, [pathname]);

  return null;
}
