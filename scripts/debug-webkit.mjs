import { webkit } from "@playwright/test";

const browser = await webkit.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
page.on("console", (message) => console.log("console:", message.type(), message.text()));
page.on("pageerror", (error) => console.log("pageerror:", error.message));
page.on("response", (response) => {
  if (response.status() >= 400) console.log("http:", response.status(), response.url());
});
await page.goto("https://vacpit.github.io/studio-pwa/s/demo-detailing/", { waitUntil: "networkidle" });
await page.waitForTimeout(2500);
const info = await page.evaluate(() => {
  const pane = document.querySelector(".nav-glass");
  const cta = document.querySelector(".glass-cta__glass");
  const gl = (() => {
    const c = document.createElement("canvas");
    return { webgl2: Boolean(c.getContext("webgl2")), webgl: Boolean(c.getContext("webgl")) };
  })();
  return {
    ua: navigator.userAgent,
    canvases: document.querySelectorAll("canvas").length,
    navHtml: document.querySelector("nav")?.outerHTML.slice(0, 500),
    scripts: [...document.querySelectorAll("script[src]")].map((node) => node.src),
    paneStyle: pane?.getAttribute("style"),
    ctaStyle: cta?.getAttribute("style"),
    paneBlur: pane ? getComputedStyle(pane).backdropFilter : null,
    paneWebkitBlur: pane ? getComputedStyle(pane).webkitBackdropFilter : null,
    gl,
  };
});
console.log(JSON.stringify(info, null, 2));
await browser.close();
