import { chromium } from "playwright";

const edge =
  process.env.EDGE_PATH ||
  "C:\\\\Program Files (x86)\\\\Microsoft\\\\Edge\\\\Application\\\\msedge.exe";
const browser = await chromium.launch({ executablePath: edge, headless: true });
const page = await browser.newPage();
page.on("pageerror", (e) => console.log("PAGEERROR", e.message));

await page.goto("http://127.0.0.1:3000/?autostart=1", {
  waitUntil: "domcontentloaded",
  timeout: 60000,
});
await page.waitForFunction(() => document.body?.dataset?.state === "playing", null, {
  timeout: 90000,
});

const before = await page.evaluate(() => ({
  phase: document.querySelector("[data-phase]")?.getAttribute("data-phase"),
  btn: Boolean(document.querySelector('[aria-label="Toggle Boarding and Fare Desk"]')),
  expanded: document
    .querySelector('[aria-label="Toggle Boarding and Fare Desk"]')
    ?.getAttribute("aria-expanded"),
  overlay: Boolean(document.querySelector('[data-testid="boarding-fare-overlay"]')),
}));
console.log("before", before);

const clicked = await page.evaluate(() => {
  const el = document.querySelector('[aria-label="Toggle Boarding and Fare Desk"]');
  if (!el) return { ok: false };
  el.click();
  return {
    ok: true,
    tag: el.tagName,
    expanded: el.getAttribute("aria-expanded"),
  };
});
console.log("clicked", clicked);
await page.waitForTimeout(1000);

const after = await page.evaluate(() => ({
  phase: document.querySelector("[data-phase]")?.getAttribute("data-phase"),
  expanded: document
    .querySelector('[aria-label="Toggle Boarding and Fare Desk"]')
    ?.getAttribute("aria-expanded"),
  overlay: Boolean(document.querySelector('[data-testid="boarding-fare-overlay"]')),
  bodyHasConductor: /Conductor|Boarding Queue|Fare Desk/i.test(document.body.innerText),
}));
console.log("after", after);
await browser.close();
