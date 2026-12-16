import { chromium } from "playwright";

const edge =
  process.env.EDGE_PATH ||
  "C:\\\\Program Files (x86)\\\\Microsoft\\\\Edge\\\\Application\\\\msedge.exe";
const browser = await chromium.launch({ executablePath: edge, headless: true });
const page = await browser.newPage();
const errors = [];
const logs = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (msg) => {
  if (msg.type() === "error" || msg.type() === "warning") logs.push(`${msg.type()}: ${msg.text()}`);
});

await page.goto("http://127.0.0.1:3000/?autostart=1", {
  waitUntil: "domcontentloaded",
  timeout: 60000,
});

for (let i = 0; i < 40; i += 1) {
  await page.waitForTimeout(2000);
  const snap = await page.evaluate(() => ({
    state: document.body?.dataset?.state || null,
    phase: document.querySelector("[data-phase]")?.getAttribute("data-phase") || null,
    text: (document.body?.innerText || "").slice(0, 240),
    hasCanvas: Boolean(document.querySelector("canvas")),
  }));
  console.log(`t=${i * 2}s`, JSON.stringify(snap));
  if (snap.state === "playing" || snap.phase === "playing") break;
  if (errors.length) break;
}

console.log("errors", errors.slice(0, 8));
console.log("logs", logs.slice(0, 12));
await browser.close();
