const { test, expect } = require("@playwright/test");
const fs = require("fs");
require("./cdn-stub").install(test);

// Seed 30 fully scored threats so Impact is far taller than the old 5000px capture cap.
function data() {
  const threats = [], vs = {}, is_ = {}, rs = {};
  for (let i = 1; i <= 30; i++) {
    threats.push({ id: i, n: "Threat " + i, d: "", cat: "Crime", cap: 3, int: 3, targets: [1] });
    vs[i] = { visibility: 3, status: 3, access: 3, collateral: 3, crime: 3, history: 3, vuln: 3 };
    is_[i] = { disruption: 3, fatalities: 2, reputation: 3, financial: 4, property: 2 };
    rs[i] = { l: 2, i: 2 };
  }
  return { ctx: { project: "Capture", client: "C" }, assets: [{ id: 1, cat: "Human Assets", desc: "Staff", sc: {} }], threats, vs, is_, rs, tx: {}, cd: {}, acc: {}, meetings: [], pois: [] };
}

test("Capture of a tall screen is not blank and is not cut off", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  let db;
  require("../api/db.js")({}, { setHeader() {}, json(o) { db = JSON.stringify(o); } });
  await page.route("**/api/db", (r) => r.fulfill({ status: 200, contentType: "application/json", body: db }));
  await page.addInitScript((d) => {
    if (!localStorage.getItem("seeded")) { localStorage.setItem("sra-rta-data", JSON.stringify(d)); localStorage.setItem("seeded", "1"); }
    window.__img = null;
    const orig = navigator.clipboard.write.bind(navigator.clipboard);
    navigator.clipboard.write = async (items) => {
      const bl = await items[0].getType("image/png");
      const bm = await createImageBitmap(bl);
      const c = document.createElement("canvas"); c.width = bm.width; c.height = bm.height;
      const g = c.getContext("2d"); g.drawImage(bm, 0, 0);
      const px = g.getImageData(0, 0, c.width, c.height).data; let ink = 0;
      for (let i = 0; i < px.length; i += 64) if (px[i] < 245) ink++;
      window.__img = { w: bm.width, h: bm.height, ink };
      return orig(items);
    };
  }, data());
  await page.addInitScript({ content: fs.readFileSync(require.resolve("html2canvas/dist/html2canvas.min.js"), "utf8") });
  await page.goto("/");
  await expect(page.locator(".sentinel-sidebar")).toBeVisible();
  await page.locator("button.sni", { hasText: "Impact" }).first().click();
  const sectionH = await page.evaluate(() => document.getElementById("section-impact").scrollHeight);
  expect(sectionH).toBeGreaterThan(5000);
  await page.locator("#section-impact button", { hasText: /Capture/ }).first().click();
  await expect.poll(() => page.evaluate(() => window.__img), { timeout: 60000 }).not.toBeNull();
  const img = await page.evaluate(() => window.__img);
  expect(img.ink).toBeGreaterThan(1000);                  // real content, not a white page
  expect(img.h / (img.w / 992)).toBeGreaterThan(sectionH * 0.9); // whole screen, not truncated at 5000px
});
