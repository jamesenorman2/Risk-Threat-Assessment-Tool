const { test, expect } = require("@playwright/test");
require("./cdn-stub").install(test);

const RELEVANCE = ["Residential", "Commercial", "Masterplan", "Transport", "Government", "Hospital", "Schools/University", "Datacentre", "Hotel"];

async function open(page, country) {
  await page.route("https://www.mi5.gov.uk/**", (r) =>
    r.fulfill({ status: 200, contentType: "text/html", headers: { "Access-Control-Allow-Origin": "*" }, body: "THE THREAT LEVEL IS SEVERE" })
  );
  await page.goto("/");
  if (country) {
    await page.locator("select").filter({ has: page.locator('option[value="Saudi Arabia"]') }).first().selectOption(country);
  }
  await page.locator("button.sni", { hasText: "Crime & Terrorism" }).click();
  await expect(page.locator("#incidents-panel")).toBeVisible();
}
const rows = (page) => page.locator("#incidents-panel tr[data-incident]");
const typeBtn = (page, t) => page.getByRole("group", { name: "Incident type" }).getByRole("button", { name: t });

test("every incident is dated 1979 or later, classified, and sourced", async ({ page }) => {
  await page.goto("/");
  const { db, types, classes, reviewed } = await page.evaluate(() => ({
    db: INCIDENT_DB, types: INCIDENT_TYPES, classes: Object.keys(INCIDENT_CLASSES), reviewed: INCIDENTS_REVIEWED,
  }));
  const problems = [];
  const seen = new Set();
  for (const i of db) {
    const bad = (m) => problems.push(`${i.inc}: ${m}`);
    if (!/^\d{4}-\d{2}(-\d{2})?$/.test(i.date)) bad("date format");
    const iso = i.date.length === 7 ? i.date + "-01" : i.date;
    const d = new Date(iso + "T00:00:00Z");
    if (isNaN(d) || d.toISOString().slice(0, 10) !== iso) bad("not a real date");
    if (i.date < "1979") bad("before 1979");
    if (i.date > reviewed) bad("later than the review date");
    if (!i.types.length || i.types.some((t) => !types.includes(t))) bad("type");
    if (!classes.includes(i.cls)) bad("classification");
    if (!i.rel.length || i.rel.some((r) => !RELEVANCE.includes(r))) bad("relevance");
    for (const k of ["inc", "det", "loc", "country"]) if (!i[k]) bad(`missing ${k}`);
    if ((i.lat === null) !== (i.lng === null) || Math.abs(i.lat) > 90 || Math.abs(i.lng) > 180) bad("coordinates");
    if (i.country === "United Kingdom" && i.lat !== null && !(i.lat > 49 && i.lat < 61 && i.lng > -9 && i.lng < 2)) bad("not in the UK");
    if (!i.src.length || i.src.some(([n, u]) => !n || !/^https:\/\/[^ ]+$/.test(u))) bad("source");
    if (seen.has(i.inc)) bad("duplicate");
    seen.add(i.inc);
  }
  expect(problems).toEqual([]);
  expect(db.some((i) => i.country !== "United Kingdom")).toBe(true);
  for (const t of types) expect(db.some((i) => i.types.includes(t)), t).toBe(true);
});

test("incidents can be filtered by type, location and classification", async ({ page }) => {
  await open(page);
  const all = await page.evaluate(() => INCIDENT_DB.filter((i) => i.date >= "2020").length);
  await expect(rows(page)).toHaveCount(all);

  await typeBtn(page, "Cyber").click();
  const cyber = await page.evaluate(() => INCIDENT_DB.filter((i) => i.date >= "2020" && i.types.includes("Cyber")).length);
  await expect(rows(page)).toHaveCount(cyber);
  await expect(typeBtn(page, "Cyber")).toHaveAttribute("aria-pressed", "true");

  await typeBtn(page, "Drone / missile").click();
  await page.getByLabel("Location").selectOption("overseas");
  const both = await page.evaluate(() => INCIDENT_DB.filter((i) =>
    i.date >= "2020" && i.country !== "United Kingdom" && (i.types.includes("Cyber") || i.types.includes("Drone / missile"))).length);
  await expect(rows(page)).toHaveCount(both);
  // The filter in force is stated outside the hidden controls, so a capture shows it.
  await expect(page.locator("#incidents-panel [aria-live]")).toContainText("Drone / missile, Cyber · overseas only");

  await page.getByLabel("Classification").selectOption("unconfirmed");
  await page.getByLabel("From").selectOption("2026");
  await expect(rows(page)).toHaveCount(0);
  await expect(page.locator("#incidents-panel")).toContainText("No listed incidents match");

  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(rows(page)).toHaveCount(all);
});

test("the filter is saved with the assessment and a damaged one is ignored", async ({ page }) => {
  await open(page);
  await typeBtn(page, "Firearms").click();
  await expect.poll(() => page.evaluate(() =>
    Object.keys(localStorage).some((k) => (localStorage.getItem(k) || "").includes('"incidentFilter":{"types":["Firearms"]'))
  ), { timeout: 15000 }).toBe(true);
  const cleaned = await page.evaluate(() => [null, "x", { types: "Cyber", where: 3, cls: "constructor", from: "1999" }].map(cleanIncidentFilter));
  for (const c of cleaned) expect(c).toEqual({ types: [], where: "all", cls: "all", from: "2020", relOnly: false });
});

test("an overseas site sees incidents in its own country first", async ({ page }) => {
  await open(page, "Saudi Arabia");
  const heads = page.locator("#incidents-panel tbody tr:not([data-incident])");
  await expect(heads.first()).toContainText("Saudi Arabia (");
  await expect(heads.nth(1)).toContainText("Other countries (");
  await expect(rows(page).first()).toContainText("Jeddah");
});

test("earlier landmark attacks are hidden until asked for, then saved with the assessment", async ({ page }) => {
  await open(page);
  const { all, recent } = await page.evaluate(() => ({ all: INCIDENT_DB.length, recent: INCIDENT_DB.filter((i) => i.date >= "2020").length }));
  expect(all).toBeGreaterThan(recent);
  await expect(rows(page)).toHaveCount(recent);
  await page.getByRole("button", { name: /Show \d+ earlier attacks/ }).click();
  await expect(rows(page)).toHaveCount(all);
  await expect(page.locator("#incidents-panel")).toContainText("(1979–PRESENT)");
  await expect(page.locator("#incidents-panel [aria-live]")).toContainText("all years");
  expect(await page.evaluate(() => cleanIncidentFilter({ from: "1979" }).from)).toBe("1979");
  await page.getByRole("button", { name: "Hide earlier attacks" }).click();
  await expect(rows(page)).toHaveCount(recent);
});
