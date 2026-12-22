const { test, expect } = require("@playwright/test");
require("./cdn-stub").install(test);
const { execFileSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

// Optional: serve React from a local folder (react.js, react-dom.js) instead of
// the CDN, for running offline or where cdnjs is blocked.
test.beforeEach(async ({ page }) => {
  const dir = process.env.RTA_REACT_DIR;
  if (!dir) return;
  const serve = (file) => (route) =>
    route.fulfill({ contentType: "text/javascript", body: fs.readFileSync(path.join(dir, file)) });
  await page.route("https://cdnjs.cloudflare.com/ajax/libs/react/**", serve("react.js"));
  await page.route("https://cdnjs.cloudflare.com/ajax/libs/react-dom/**", serve("react-dom.js"));
});

// ── Nothing secret is shipped to the browser ─────────────────────────────

test("the build never embeds environment secrets in the bundle", async () => {
  test.setTimeout(120000);
  const sentinel = "SENTINEL-must-not-ship-9f3a1c";
  execFileSync("node", ["build.js"], {
    cwd: path.join(__dirname, ".."),
    env: { ...process.env, APP_PASSWORD: sentinel },
    stdio: "ignore",
  });
  const bundle = fs.readFileSync(path.join(__dirname, "..", "dist", "index.html"), "utf8");
  expect(bundle.includes(sentinel)).toBe(false);
  expect(bundle.includes("__API_SECRET__")).toBe(false);
});

// ── A malicious assessment file cannot run script in the print window ────

test("an assessment file carrying script cannot execute in the print window", async ({ page, context }) => {
  const defaults = {};
  require("../api/db.js")({ headers: {} }, { setHeader() {}, status() { return this; }, json(o) { Object.assign(defaults, o); } });
  const payload = `<svg onload="window.__pwned=1;window.opener&&(window.opener.__pwned=1)">`;
  const evil = {
    ctx: { project: "Evil", client: "X" },
    assets: defaults.DEF_ASSETS.slice(0, 2).map((a) => ({
      ...a,
      sc: { opImpact: payload, dependencies: 3, impactPeople: 3, impactEnv: 3 },
    })),
    threats: defaults.DEF_THREATS.slice(0, 2),
    vs: {}, is_: {}, cd: {}, tx: {}, rs: {}, acc: {}, meetings: [], pois: [], treatmentMeasures: {},
  };
  const file = path.join(os.tmpdir(), `rta-evil-${process.pid}.json`);
  fs.writeFileSync(file, JSON.stringify(evil));

  await page.goto("/");
  await expect(page.locator(".sentinel-sidebar")).toBeVisible();
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.locator("button.stb-btn", { hasText: "Load" }).first().click(),
  ]);
  await chooser.setFiles(file);
  await expect(page.locator(".bc-proj").first()).toHaveText("Evil");

  await page.locator("button.stb-btn", { hasText: "Export" }).click();
  const [popup] = await Promise.all([
    context.waitForEvent("page"),
    page.locator("button", { hasText: "Print / HTML" }).click(),
  ]);
  await popup.waitForLoadState("domcontentloaded");
  await page.waitForTimeout(800);

  const html = await popup.content();
  expect(html).toContain("Content-Security-Policy");      // scripts forbidden in this document
  expect(html).not.toContain("<svg onload");               // the payload is escaped, not live markup
  expect(await popup.evaluate(() => window.__pwned || null)).toBeNull();
  expect(await page.evaluate(() => window.__pwned || null)).toBeNull();
  fs.rmSync(file, { force: true });
});

// ── Client data is never uploaded anywhere ───────────────────────────────

test("the online app has no cloud back-up: no GitHub requests, no token kept", async ({ page }) => {
  const gh = [];
  await page.route("https://api.github.com/**", (route) => { gh.push(route.request().method() + " " + route.request().url()); return route.abort(); });
  await page.addInitScript(() => {
    if (!localStorage.getItem("seeded")) {
      localStorage.setItem("sra-rta-data", JSON.stringify({ ctx: { project: "NoCloud" }, assets: [], threats: [], ghConfig: { token: "ghp_old_token", repo: "r", owner: "o", enabled: true } }));
      localStorage.setItem("seeded", "1");
    }
  });
  await page.goto("/");
  await expect(page.locator(".sentinel-sidebar")).toBeVisible();
  await page.locator("button.sni", { hasText: "Settings" }).click();
  await expect(page.getByText(/Cloud back-up is switched off/)).toBeVisible();
  await expect(page.getByPlaceholder(/ghp_xxxx/)).toBeHidden();
  await page.locator("button.stb-btn-primary", { hasText: "Save" }).click();
  await page.waitForTimeout(1500);
  expect(gh).toEqual([]);
  // an old token in a previous autosave is not reloaded and is dropped on the next save
  const stored = await page.evaluate(() => Object.keys(localStorage).map((k) => localStorage.getItem(k)).join("\n"));
  expect(stored).not.toContain("ghp_old_token");
});
