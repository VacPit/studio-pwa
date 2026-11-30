import { createContext, useContext } from "react";
import type { Booking, Studio } from "./lib/schema";

export interface StudioContextValue {
  slug: string;
  studio: Studio;
  bookings: Booking[];
  refetch: () => void;
}

export const StudioContext = createContext<StudioContextValue | null>(null);

export function useStudio(): StudioContextValue {
  const value = useContext(StudioContext);
  if (!value) throw new Error("Контекст студии недоступен");
  return value;
}
