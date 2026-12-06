import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });

// fresh context: seed IDB from bundled, then reload to see the cache hit
await page.goto("http://localhost:4173/outsavvy-explorer/");
await page.waitForTimeout(2500);
console.log("pins:", await page.locator(".pinwrap").count());
console.log("first-visit note:", (await page.locator(".build-note").textContent()).trim());

await page.reload();
await page.waitForTimeout(2000);
console.log("reload note:", (await page.locator(".build-note").textContent()).trim());

// search via hash and via typing
await page.evaluate(() => { location.hash = "#d=5-18&q=yoga"; });
await page.waitForTimeout(500);
console.log("hash q=yoga:", (await page.locator(".result-count").textContent()).trim());
await page.fill(".search input", "superstore");
await page.waitForTimeout(500);
console.log("typed 'superstore':", (await page.locator(".result-count").textContent()).trim(), "|", await page.evaluate(() => location.hash));

// tooltip card: image link opens event page, no Book button
const pinBox = await page.evaluate(() => {
  const r = document.getElementById("map").getBoundingClientRect();
  const pins = [...document.querySelectorAll(".pinwrap")]
    .map((el) => el.getBoundingClientRect())
    .filter((b) => b.x > r.left + 20 && b.x < r.right - 20 && b.y > r.top + 20 && b.y < r.bottom - 80);
  return pins[0] ? { x: pins[0].x, y: pins[0].y } : null;
});
await page.mouse.move(pinBox.x, pinBox.y);
await page.waitForTimeout(400);
console.log("book button removed:", (await page.locator(".tip .book").count()) === 0);
console.log("image is link:", await page.locator(".tip a.img-link").count());
const href = await page.locator(".tip a.img-link").getAttribute("href");
console.log("link href:", href);

// tile quality: key in URL (not as option)
const tileSrc = await page.evaluate(() => document.querySelector(".leaflet-tile")?.src ?? "none");
console.log("tile has key:", tileSrc.includes("key=cb1_"), "|", tileSrc.slice(0, 90));

console.log("page errors:", errors.length ? errors.slice(0, 5) : "none");
await browser.close();
