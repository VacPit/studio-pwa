import React from "react";
import ReactDOM from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { App } from "./App";
import { Home } from "./pages/Home";
import { Services } from "./pages/Services";
import { BookingPage } from "./pages/Booking";
import { MyBooking } from "./pages/MyBooking";
import { Owner } from "./pages/Owner";
import { NotFound } from "./pages/NotFound";
import "./styles.css";

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 10_000, retry: false } },
});

const redirected = sessionStorage.getItem("studio-pwa:redirect");
if (redirected) {
  sessionStorage.removeItem("studio-pwa:redirect");
  window.history.replaceState(null, "", redirected);
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <Routes>
          <Route path="/" element={<NotFound />} />
          <Route path="/s/:slug" element={<App />}>
            <Route index element={<Home />} />
            <Route path="services" element={<Services />} />
            <Route path="booking" element={<BookingPage />} />
            <Route path="my" element={<MyBooking />} />
            <Route path="owner" element={<Owner />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>,
);
