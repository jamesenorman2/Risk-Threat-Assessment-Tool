const { test, expect } = require("@playwright/test");
require("./cdn-stub").install(test);

// Seed an assessment through the legacy single-slot key the app migrates on load.
function seed(data) {
  return (d) => {
    if (!localStorage.getItem("seeded")) {
      localStorage.setItem("sra-rta-data", JSON.stringify(d));
      localStorage.setItem("seeded", "1");
    }
  };
}
const BASE = {
  ctx: { project: "Regression", client: "Client" },
  assets: [{ id: 1, cat: "Human Assets", desc: "Staff", sc: {} }],
  threats: [
    { id: 1, n: "Alpha", d: "", cat: "Crime", cap: 3, int: 3, targets: [1] },
    { id: 2, n: "Beta", d: "", cat: "Crime", cap: 3, int: 3, targets: [1] },
    { id: 3, n: "Gamma", d: "", cat: "Crime", cap: 5, int: 5, targets: [1] },
  ],
  vs: { 3: { visibility: 5, status: 5, access: 5, collateral: 5, crime: 5, history: 5, vuln: 5 } },
  is_: { 3: { disruption: 5, fatalities: 5, reputation: 5, financial: 5, property: 5 } },
  rs: { 3: { l: 1, i: 1 } },
  tx: { 3: "Reduce" },
  cd: {}, acc: {}, meetings: [], pois: [],
};

// The static test server has no API; serve the real /api/db handler's output.
async function routeDb(page) {
  let body;
  require("../api/db.js")({}, { setHeader() {}, json(o) { body = JSON.stringify(o); } });
  await page.route("**/api/db", (r) => r.fulfill({ status: 200, contentType: "application/json", body }));
}

async function open(page, data) {
  await routeDb(page);
  await page.route("https://www.mi5.gov.uk/**", (r) => r.fulfill({ status: 200, contentType: "text/html", headers: { "Access-Control-Allow-Origin": "*" }, body: "THREAT LEVEL IS SEVERE" }));
  await page.addInitScript(seed(), data);
  await page.goto("/");
  await expect(page.locator(".sentinel-sidebar")).toBeVisible();
}
const tab = (page, name) => page.locator("button.sni", { hasText: name }).click();
const saved = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("sra-rta-data:" + localStorage.getItem("sra-rta-active"))));

// ── Risk engine ──────────────────────────────────────────────────────────
test("risk engine: deterministic scores, life-safety override, residual check", async ({ page }) => {
  await open(page, BASE);
  const r = await page.evaluate(() => {
    const full = { visibility: 4, status: 4, access: 4, collateral: 4, crime: 4, history: 4, vuln: 4 };
    const a = computeRiskCore({ cap: 3, int: 4 }, full, { disruption: 3, fatalities: 3, reputation: 3, financial: 3, property: 3 }, { l: 2, i: 2 });
    const b = computeRiskCore({ cap: 3, int: 3 }, full, { disruption: 1, fatalities: 4, reputation: 1, financial: 1, property: 1 }, {});
    const c = computeRiskCore({ cap: 3, int: 3 }, {}, {}, {});
    const d = computeRiskCore({ cap: 3, int: 3 }, full, { disruption: 2, fatalities: 2, reputation: 2, financial: 2, property: 2 }, { l: 5, i: 5 });
    const viaSave = computeRisksFromSave({ threats: [{ id: 1, n: "X", cap: 3, int: 4 }], vs: { 1: full }, is_: { 1: { disruption: 3, fatalities: 3, reputation: 3, financial: 3, property: 3 } }, rs: { 1: { l: 2, i: 2 } } })[0];
    return { a, b, c, d, viaSave };
  });
  expect(r.a.sc).toBe(4); // (3+4)/2 = 3.5 rounds up
  expect(r.a.lik).toBe(4);
  expect(r.a.imp).toBe(3);
  expect(r.a.rat).toBe("High");
  expect(r.b.lifeSafetyOverride).toBe(true); // fatalities >= 4 floors impact at 4
  expect(r.b.imp).toBe(4);
  expect(r.c.rat).toBeNull(); // incomplete input never yields a rating
  expect(r.d.resAboveInherent).toBe(true);
  // compare feature and live register use the same engine
  expect(r.viaSave.rat).toBe(r.a.rat);
  expect(r.viaSave.resRat).toBe(r.a.resRat);
});

// ── Deleting a threat must not leave data for the next one to inherit ────
test("deleting a threat removes its scores; a new threat starts empty", async ({ page }) => {
  await open(page, BASE);
  await tab(page, "Threats");
  await page.locator("#section-threats button.del").last().click();
  await page.getByRole("button", { name: /Add Threat/i }).first().click();
  await page.getByText(/Custom Threat/i).first().click();
  await page.waitForTimeout(1200); // autosave debounce
  const d = await saved(page);
  const fresh = d.threats[d.threats.length - 1];
  expect(d.threats.map((t) => t.n)).toEqual(["Alpha", "Beta", ""]);
  for (const k of ["vs", "is_", "rs", "tx"]) expect(Object.keys(d[k])).not.toContain(String(fresh.id));
});

// ── Saving problems are reported, never hidden ───────────────────────────
test("a failed browser save shows a visible warning instead of 'saved'", async ({ page }) => {
  await open(page, BASE);
  await page.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (String(k).startsWith("sra-rta-data:")) throw new DOMException("full", "QuotaExceededError");
      return orig.call(this, k, v);
    };
  });
  await tab(page, "Threats");
  await page.getByRole("button", { name: /Add Threat/i }).first().click();
  await page.getByText(/Custom Threat/i).first().click();
  await expect(page.locator('[role="alert"]', { hasText: "NOT SAVED" })).toBeVisible({ timeout: 5000 });
});

// ── One measure applied to many threats ──────────────────────────────────
test("bulk apply records one measure against ticked threats, without duplicates", async ({ page }) => {
  await open(page, BASE);
  await tab(page, "Treatments & Residual Risk");
  await page.locator("summary", { hasText: "Apply one measure to many threats" }).click();
  await page.getByLabel("Measure to apply").fill("CCTV at all entrances");
  await page.getByRole("button", { name: "All", exact: true }).click();
  await page.getByRole("button", { name: "Apply to ticked threats" }).click();
  await page.getByRole("button", { name: "Apply to ticked threats" }).click(); // second run must not duplicate
  await page.waitForTimeout(1200);
  const d = await saved(page);
  const tm = d.treatmentMeasures || {};
  for (const id of [1, 2, 3]) expect(tm[id][1]).toEqual(["CCTV at all entrances"]);
});

// ── Quick-fill presets (tiered shape) and wizard counts ──────────────────
test("threat quick-fill works with tiered presets, keeps matching scores, drops the rest", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // "Burglary" is in the Residential Recommended tier; "Gamma" is not in any preset
  await open(page, {
    ...BASE,
    threats: [{ id: 1, n: "Burglary", d: "", cat: "Crime", cap: 4, int: 4, targets: [1] }, { id: 2, n: "Gamma", d: "", cat: "Crime", cap: 5, int: 5, targets: [1] }],
    vs: { 1: { vuln: 3 }, 2: { vuln: 5 } }, is_: {}, rs: { 2: { l: 1, i: 1 } }, tx: { 2: "Reduce" },
  });
  await tab(page, "Threats");
  await page.locator(".preset-btn", { hasText: "Residential" }).first().click();
  await page.getByRole("button", { name: "Change preset" }).click();
  await expect.poll(async () => page.locator("#section-threats button.del").count()).toBeGreaterThan(5);
  await page.waitForTimeout(1200);
  const d = await saved(page);
  expect(errors).toEqual([]);
  expect(d.threats.map((t) => t.n)).not.toContain("Gamma");
  const cyber = d.threats.find((t) => t.n === "Burglary");
  expect(cyber && cyber.cap).toBe(4); // score carried over
  // nothing from the dropped threat may be attached to a different one
  const ids = d.threats.map((t) => String(t.id));
  for (const k of ["vs", "is_", "rs", "tx"]) {
    for (const key of Object.keys(d[k])) expect(ids).toContain(key);
  }
  expect(d.rs[cyber.id]).toBeUndefined();
});

test("setup wizard shows real threat counts, never 'undefined'", async ({ page }) => {
  await routeDb(page);
  await page.route("https://www.mi5.gov.uk/**", (r) => r.fulfill({ status: 200, body: "" }));
  await page.goto("/");
  await expect(page.getByText("Assessment Setup", { exact: false }).first()).toBeVisible();
  await expect(page.locator("body")).not.toContainText("undefined threats");
});
