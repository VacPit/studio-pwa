import { chromium, webkit } from "@playwright/test";

const url = process.argv[2] ?? "https://vacpit.github.io/studio-pwa/s/demo-detailing/";
const out = process.argv[3] ?? ".";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
await page.goto(url, { waitUntil: "networkidle" });
await page.waitForTimeout(3000);
await page.screenshot({ path: `${out}/studio-desktop.png` });
await browser.close();

const mobileBrowser = await webkit.launch();
const mobile = await mobileBrowser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
await mobile.goto(url, { waitUntil: "networkidle" });
await mobile.waitForTimeout(3000);
await mobile.screenshot({ path: `${out}/studio-mobile.png` });
await mobileBrowser.close();
console.log("screenshots saved");
