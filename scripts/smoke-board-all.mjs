/**
 * Focused headless smoke: autostart → open desk → Board All → passengers > 0.
 */
import { chromium } from "playwright";

const url = process.argv[2] || "http://127.0.0.1:3000/?autostart=1";
const edge =
  process.env.EDGE_PATH ||
  "C:\\\\Program Files (x86)\\\\Microsoft\\\\Edge\\\\Application\\\\msedge.exe";

const browser = await chromium.launch({
  executablePath: edge,
  headless: true,
  args: ["--disable-dev-shm-usage"],
});
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));

await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForFunction(() => document.body?.dataset?.state === "playing", null, {
  timeout: 120000,
});
await page.waitForTimeout(3000);

await page.waitForTimeout(4000);
await page.waitForFunction(
  () => Boolean(document.querySelector('[aria-label="Toggle Boarding and Fare Desk"]')),
  null,
  { timeout: 90000 },
);

for (let i = 0; i < 6; i += 1) {
  const open = await page.evaluate(() =>
    Boolean(document.querySelector('[data-testid="boarding-fare-overlay"]')),
  );
  if (open) break;
  await page.evaluate(() => {
    document.querySelector('[aria-label="Toggle Boarding and Fare Desk"]')?.click();
  });
  await page.waitForTimeout(1000);
}

const desk = await page.evaluate(() => {
  const el = document.querySelector('[data-testid="boarding-fare-overlay"]');
  return el ? el.textContent || "" : "";
});

const boarded = await page.evaluate(() => {
  const btn = [...document.querySelectorAll("button")].find(
    (b) => /Board All/i.test(b.textContent || "") && !b.disabled,
  );
  if (!btn) return false;
  btn.click();
  return true;
});

await page.waitForTimeout(2000);
const hud = await page.evaluate(() => document.body.innerText.slice(0, 2500));
const m = hud.match(/PASSENGERS\s*(\d)\s*\/\s*(\d)/i);
const onBoard = m ? Number(m[1]) : null;
const seats = m ? Number(m[2]) : null;

await browser.close();

const ok = Boolean(desk) && boarded && onBoard !== null && onBoard > 0 && errors.length === 0;
console.log(
  JSON.stringify(
    {
      ok,
      deskOpen: Boolean(desk),
      boarded,
      onBoard,
      seats,
      queueHint: /Board All\s*\((\d+)\)/.test(desk) ? desk.match(/Board All\s*\((\d+)\)/)?.[1] : null,
      pageErrors: errors.slice(0, 5),
      deskSnippet: desk.slice(0, 220).replace(/\s+/g, " "),
    },
    null,
    2,
  ),
);
process.exit(ok ? 0 : 1);
