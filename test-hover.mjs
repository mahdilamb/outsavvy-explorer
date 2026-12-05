import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on("pageerror", (e) => console.log("PAGEERROR:", e.message));
await page.goto("file:///Users/mahdilamb/Documents/projects/outsavvyyyy/mockup.html");
await page.waitForTimeout(1500); // Today: one event

// pan/zoom so the only pin sits mid-map, away from bars and edges
await page.evaluate(() => map.setView([51.446, -0.065], 13));
await page.waitForTimeout(400);

const pt = await page.evaluate(() => {
  const p = map.latLngToContainerPoint([51.446, -0.065]);
  const r = document.getElementById("map").getBoundingClientRect();
  return { x: r.left + p.x, y: r.top + p.y };
});
const count = () => page.locator(".leaflet-tooltip").count();
console.log("== SINGLE-EVENT pin, isolated ==");
console.log("pins:", await page.locator(".pinwrap").count(), "at", pt);

await page.mouse.move(pt.x, pt.y);
await page.waitForTimeout(250);
console.log("opens on hover:", (await count()) === 1);
console.log("no stepper for single:", (await page.locator(".s-count").count()) === 0);

await page.mouse.move(pt.x, pt.y + 60, { steps: 10, delay: 45 });
await page.mouse.move(pt.x, pt.y + 120, { steps: 8, delay: 45 });
await page.waitForTimeout(120);
console.log("slow travel into card stays open:", (await count()) === 1);

await page.mouse.move(pt.x + 30, pt.y + 190);
await page.waitForTimeout(150);
console.log("open while on card:", (await count()) === 1);

await page.mouse.move(pt.x + 260, pt.y + 190, { steps: 4 });
await page.waitForTimeout(200);
console.log("closes after leaving card sideways:", (await count()) === 0);

await page.mouse.move(pt.x, pt.y);
await page.waitForTimeout(150);
await page.mouse.move(pt.x - 260, pt.y - 40, { steps: 4 });
await page.waitForTimeout(200);
console.log("graze + sideways exit closes:", (await count()) === 0);

await page.mouse.move(pt.x, pt.y);
await page.waitForTimeout(200);
await page.mouse.move(pt.x, pt.y + 130, { steps: 8, delay: 30 });
await page.mouse.move(pt.x, pt.y, { steps: 8, delay: 30 });
await page.waitForTimeout(500);
console.log("roundtrip stays open:", (await count()) === 1);

// click-to-pin (single): from hover-open state
await page.mouse.down(); await page.mouse.up();
await page.mouse.move(pt.x + 260, pt.y + 60, { steps: 4 });
await page.waitForTimeout(300);
console.log("click-pin: stays open after move away:", (await count()) === 1);
await page.keyboard.press("Escape");
await page.waitForTimeout(250);
console.log("Esc closes pinned:", (await count()) === 0);

// click-to-pin from fully closed state
await page.mouse.move(pt.x + 300, pt.y + 150);
await page.waitForTimeout(300);
await page.mouse.click(pt.x, pt.y);
await page.waitForTimeout(250);
console.log("click opens tooltip:", (await count()) === 1);
await page.mouse.move(pt.x + 260, pt.y + 60, { steps: 4 });
await page.waitForTimeout(300);
console.log("pinned persists:", (await count()) === 1);
await page.mouse.click(pt.x, pt.y); // second click toggles closed
await page.waitForTimeout(250);
console.log("second click toggles closed:", (await count()) === 0);

await browser.close();
