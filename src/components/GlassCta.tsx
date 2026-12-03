import type { ReactNode } from "react";
import { Link } from "react-router-dom";

export function GlassCta({ children, onClick, to }: { children: ReactNode; onClick?: () => void; to?: string }) {
  const label = <span className="glass-cta__label">{children}</span>;
  return (
    <span className="glass-cta">
      <span className="glass-cta__glass" aria-hidden="true" />
      {to ? (
        <Link to={to} className="glass-cta__link">
          {label}
        </Link>
      ) : (
        <button type="button" className="glass-cta__link" onClick={onClick}>
          {label}
        </button>
      )}
    </span>
  );
}
