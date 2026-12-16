/**
 * Headless Edge: autostart Keke → boarding desk → Board All → mechanic → parts.
 * Usage: node scripts/smoke-play-loop.mjs [url]
 */
import { chromium } from "playwright";

const url = process.argv[2] || "http://127.0.0.1:3000/?autostart=1";
const edge =
  process.env.EDGE_PATH ||
  "C:\\\\Program Files (x86)\\\\Microsoft\\\\Edge\\\\Application\\\\msedge.exe";

const browser = await chromium.launch({
  executablePath: edge,
  headless: true,
  args: ["--disable-dev-shm-usage", "--js-flags=--max-old-space-size=512"],
});
const page = await browser.newPage();
page.setDefaultTimeout(20000);
const errors = [];
page.on("pageerror", (err) => errors.push(String(err)));

const clickAria = (label) =>
  page.evaluate((aria) => {
    const el = document.querySelector(`[aria-label="${aria}"]`);
    if (!el) return false;
    el.click();
    return true;
  }, label);

const clickButtonText = (reSource) =>
  page.evaluate((source) => {
    const re = new RegExp(source, "i");
    const buttons = [...document.querySelectorAll("button")];
    const match = buttons.find((b) => re.test(b.textContent || "") && !b.disabled);
    if (!match) return false;
    match.click();
    return true;
  }, reSource);

await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForFunction(() => document.body?.dataset?.state === "playing", null, {
  timeout: 120000,
});
// Give HUD + traffic/boarding systems a beat after phase flip
await page.waitForTimeout(2500);

const hud = await page.evaluate(() => document.body.innerText.slice(0, 1600));
const bankedMatch = hud.match(/BANKED\s*₦([\d,]+)/i);
const banked = bankedMatch ? Number(bankedMatch[1].replace(/,/g, "")) : null;

await page.waitForFunction(
  () => Boolean(document.querySelector('[aria-label="Toggle Boarding and Fare Desk"]')),
  null,
  { timeout: 30000 },
);

let deskOpen = false;
for (let i = 0; i < 5 && !deskOpen; i += 1) {
  const already = await page.evaluate(() =>
    Boolean(document.querySelector('[data-testid="boarding-fare-overlay"]')),
  );
  if (already) {
    deskOpen = true;
    break;
  }
  await clickAria("Toggle Boarding and Fare Desk");
  await page.waitForTimeout(1000);
  deskOpen = await page.evaluate(() =>
    Boolean(document.querySelector('[data-testid="boarding-fare-overlay"]')),
  );
}

const beforeBoard = deskOpen
  ? await page.evaluate(
      () => document.querySelector('[data-testid="boarding-fare-overlay"]')?.textContent || "",
    )
  : "";
const boarded = deskOpen ? await clickButtonText("Board All") : false;
await page.waitForTimeout(1500);
const afterBoardHud = await page.evaluate(() => document.body.innerText.slice(0, 2200));
const passengerMatch = afterBoardHud.match(/PASSENGERS\s*(\d)\s*\/\s*(\d)/i);
const passengersOnBoard = passengerMatch ? Number(passengerMatch[1]) : null;

await clickButtonText("Fare & Tickets");
await page.waitForTimeout(500);
const farePane = deskOpen
  ? await page.evaluate(
      () => document.querySelector('[data-testid="boarding-fare-overlay"]')?.textContent || "",
    )
  : "";

await clickAria("Close Boarding and Fare Desk");
await page.waitForTimeout(400);

const mechanicOpened = await clickAria("Open Roadside Mechanic and Diagnostics");
await page.waitForTimeout(800);
const mechanicText = await page.evaluate(() => document.body.innerText.slice(0, 2500));
const mechanicVisible = /Mechanic|Servicing|Wear|Repair|Engine/i.test(mechanicText);
await clickAria("Close Mechanic Servicing Station");
await page.keyboard.press("Escape").catch(() => undefined);
await page.waitForTimeout(500);

const partsOpened = await clickAria("Open Automobile Parts Shop");
await page.waitForTimeout(800);
const partsText = await page.evaluate(() => document.body.innerText.slice(0, 2500));
const partsVisible = /Parts|Spare|Upgrade|Inventory|Automobile Parts/i.test(partsText);

await browser.close();

const ok =
  banked === 30000 &&
  deskOpen &&
  boarded &&
  typeof passengersOnBoard === "number" &&
  passengersOnBoard > 0 &&
  mechanicVisible &&
  errors.length === 0;

console.log(
  JSON.stringify(
    {
      ok,
      banked,
      deskOpen,
      boarded,
      passengersOnBoard,
      farePaneHint: /ticket|due|fare|collect/i.test(farePane || ""),
      beforeBoardSnippet: beforeBoard.slice(0, 180).replace(/\s+/g, " "),
      mechanicOpened,
      mechanicVisible,
      partsOpened,
      partsVisible,
      pageErrors: errors.slice(0, 5),
    },
    null,
    2,
  ),
);

if (!ok) process.exit(1);
