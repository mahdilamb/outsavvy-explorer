import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });

await page.goto("http://localhost:4173/");
await page.waitForTimeout(2500);

console.log("pins:", await page.locator(".pinwrap").count());
console.log("default hash:", await page.evaluate(() => location.hash));
console.log("result count:", (await page.locator(".result-count").textContent()).trim());

// hover a visible pin (pins may exist outside the viewport)
const pinBox = await page.evaluate(() => {
  const r = document.getElementById("map").getBoundingClientRect();
  const pins = [...document.querySelectorAll(".pinwrap")]
    .map((el) => el.getBoundingClientRect())
    .filter((b) => b.x > r.left + 20 && b.x < r.right - 20 && b.y > r.top + 20 && b.y < r.bottom - 80);
  return pins[0] ? { x: pins[0].x, y: pins[0].y } : null;
});
if (!pinBox) throw new Error("no visible pin");
await page.mouse.move(pinBox.x, pinBox.y);
await page.waitForTimeout(400);
console.log("tooltip on hover:", await page.locator(".leaflet-tooltip").count());

// hash-driven filtering: set a single day via URL
await page.evaluate(() => { location.hash = "#d=6"; });
await page.waitForTimeout(500);
console.log("hash #d=6 count:", (await page.locator(".result-count").textContent()).trim());

// category + price via hash
await page.evaluate(() => { location.hash = "#d=5-18&c=Drag&p=any"; });
await page.waitForTimeout(500);
console.log("hash drag filter count:", (await page.locator(".result-count").textContent()).trim());
console.log("chips on:", await page.locator(".chips .chip.on").count());

// click a chip -> hash updates
await page.locator(".chip[data-c='Social']").click();
await page.waitForTimeout(400);
console.log("hash after chip click:", await page.evaluate(() => location.hash));

// IndexedDB cache populated?
const cached = await page.evaluate(async () => {
  const req = indexedDB.open("outsavvy-explorer");
  return await new Promise((resolve) => {
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction("cache", "readonly");
      const r = tx.objectStore("cache").get("events");
      r.onsuccess = () => resolve(r.result ? { len: r.result.value.length, savedAt: !!r.result.savedAt } : null);
      r.onerror = () => resolve(null);
    };
    req.onerror = () => resolve(null);
  });
});
console.log("idb cache:", cached);

// reload → should hydrate from idb
await page.reload();
await page.waitForTimeout(2000);
console.log("after reload build-note:", (await page.locator(".build-note").textContent()).trim());

console.log("page errors:", errors.length ? errors.slice(0, 5) : "none");
await browser.close();
