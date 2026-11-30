import type { ReactNode } from "react";
import { Link } from "react-router-dom";

export function GlassCta({ children, onClick, to }: { children: ReactNode; onClick?: () => void; to?: string }) {
  const className = "glass-cta";
  if (to) {
    return (
      <Link to={to} className={className}>
        <span className="glass-cta__label">{children}</span>
      </Link>
    );
  }
  return (
    <button type="button" className={className} onClick={onClick}>
      <span className="glass-cta__label">{children}</span>
    </button>
  );
}
