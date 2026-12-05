import { chromium } from "playwright";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on("pageerror", (e) => console.log("PAGEERROR:", e.message));

await page.goto("file:///Users/mahdilamb/Documents/projects/outsavvyyyy/mockup.html");
await page.waitForTimeout(1500);

// show all events (Next 2 weeks chip)
await page.locator(".quick .chip[data-q='14']").click();
await page.waitForTimeout(500);

// find the Dalston Superstore pin (3 events) by lat/lng
const pt = await page.evaluate(() => {
  const p = map.latLngToContainerPoint([51.547, -0.072]);
  const r = document.getElementById("map").getBoundingClientRect();
  return { x: r.left + p.x, y: r.top + p.y };
});
await page.mouse.move(pt.x, pt.y);
await page.waitForTimeout(400);
console.log("tooltip open on hover:", await page.locator(".leaflet-tooltip").count());
console.log("stepper visible:", await page.locator(".s-count").textContent());

// click diamond to pin, then move mouse away
await page.mouse.down(); await page.mouse.up();
await page.mouse.move(20, 400);
await page.waitForTimeout(300);
console.log("tooltip still open after pin + move away:", await page.locator(".leaflet-tooltip").count());

// click NEXT arrow
const before = (await page.locator(".s-count").textContent()).trim();
await page.locator(".s-btn[data-s='1']").click();
await page.waitForTimeout(300);
const after = (await page.locator(".s-count").textContent()).trim();
console.log(`stepper: ${before} -> ${after}  (arrow click works: ${before !== after})`);

// click a row of another date
const n = await page.locator(".also-row").count();
await page.locator(".also-row").nth(n - 1).click();
await page.waitForTimeout(300);
console.log("stepper after row click:", (await page.locator(".s-count").textContent()).trim());
console.log("h4 after row click:", (await page.locator(".tip h4").textContent()).trim());

// Esc closes
await page.keyboard.press("Escape");
await page.waitForTimeout(300);
console.log("tooltip closed on Esc:", (await page.locator(".leaflet-tooltip").count()) === 0);

await browser.close();
