/**
 * Headless Edge smoke: Vite ?autostart=1 reaches playing with a purchased Keke,
 * then opens boarding/fare and ops surfaces used in the Lagos loop.
 * Usage: node scripts/smoke-autostart.mjs [url]
 */
import { chromium } from "playwright";

const url = process.argv[2] || "http://127.0.0.1:3000/?autostart=1";
const edge =
  process.env.EDGE_PATH ||
  "C:\\\\Program Files (x86)\\\\Microsoft\\\\Edge\\\\Application\\\\msedge.exe";

const browser = await chromium.launch({
  executablePath: edge,
  headless: true,
});
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (err) => errors.push(String(err)));

await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForFunction(
  () => document.body?.dataset?.state === "playing",
  null,
  { timeout: 90000 },
);

const state = await page.evaluate(() => document.body.dataset.state);
const phase = await page.evaluate(() =>
  document.querySelector("[data-phase]")?.getAttribute("data-phase"),
);
const hudText = await page.evaluate(() => document.body.innerText.slice(0, 1600));

const clickAria = (label) =>
  page.evaluate((aria) => {
    const el = document.querySelector(`[aria-label="${aria}"]`);
    if (!el) return false;
    el.click();
    return true;
  }, label);

await page.waitForFunction(
  () => Boolean(document.querySelector('[aria-label="Toggle Boarding and Fare Desk"]')),
  null,
  { timeout: 30000 },
);

let boardingVisible = false;
let boardingCopy = "";
let faresClicked = false;
for (let attempt = 0; attempt < 3 && !boardingVisible; attempt += 1) {
  faresClicked = await clickAria("Toggle Boarding and Fare Desk");
  try {
    await page.waitForFunction(
      () => Boolean(document.querySelector('[data-testid="boarding-fare-overlay"]')),
      null,
      { timeout: 8000 },
    );
    boardingVisible = true;
    boardingCopy = await page.locator('[data-testid="boarding-fare-overlay"]').innerText();
  } catch {
    // retry toggle
  }
}

await clickAria("Close Boarding and Fare Desk");
const opsClicked = await clickAria("Open Operations Hub");
await page.waitForTimeout(800);
const afterOps = await page.evaluate(() => document.body.innerText.slice(0, 2400));
const opsOpen = /Operations|TRC Coins|Season|Rankings|Gifts|Wallet|Danfo Duel/i.test(afterOps);

await browser.close();

const bankedMatch = hudText.match(/BANKED\s*₦([\d,]+)/i);
const banked = bankedMatch ? Number(bankedMatch[1].replace(/,/g, "")) : null;
const hasNaira = /₦|BANKED|TODAY CASH/i.test(hudText);
const hasKekeHint = /OJOTA|0\/3|GEAR|FUEL/i.test(hudText);
const deskLooksRight = /Boarding|Fare|Conductor|Queue|Seat/i.test(boardingCopy);

const ok =
  state === "playing" &&
  errors.length === 0 &&
  banked === 30000 &&
  boardingVisible &&
  deskLooksRight;

console.log(
  JSON.stringify(
    {
      ok,
      state,
      phase,
      banked,
      hasNaira,
      hasKekeHint,
      faresClicked,
      boardingVisible,
      deskLooksRight,
      opsClicked,
      opsOpen,
      pageErrors: errors.slice(0, 5),
      hudSnippet: hudText.slice(0, 280).replace(/\s+/g, " "),
      boardingSnippet: boardingCopy.slice(0, 200).replace(/\s+/g, " "),
    },
    null,
    2,
  ),
);

if (!ok) process.exit(1);
