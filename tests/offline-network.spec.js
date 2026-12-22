// Proves the standalone offline build never touches the network, and that work
// stays in the browser (localStorage) and in saved JSON files.
//
// Two independent checks run on the real built file, opened from file://:
//   - every request that is not file:/data:/blob: is trapped and recorded
//   - every Content-Security-Policy violation is recorded
// During a normal tour of the app BOTH lists must stay empty. (The page's CSP
// forbids all remote access, so a violation means some code path tried.)
const { test, expect } = require("@playwright/test");
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
let OFFLINE_URL;

test.beforeAll(() => {
  execFileSync("node", ["build.js"], { cwd: root, stdio: "ignore" });
  const version = fs.readFileSync(path.join(root, "index.html"), "utf8").match(/const VERSION="([\d.]+)"/)[1];
  OFFLINE_URL = "file://" + (process.env.RTA_OFFLINE_FILE || path.join(root, "dist-offline", `Risk-Threat-Assessment-Tool-v${version}-offline.html`));
  expect(fs.existsSync(OFFLINE_URL.replace("file://", ""))).toBe(true);
}, 120000);

const SEED = {
  ctx: { project: "Offline Proof", client: "Client", postcode: "SW1A 1AA" },
  assets: [{ id: 1, cat: "Human Assets", desc: "Staff", sc: {} }],
  threats: [{ id: 1, n: "Alpha", d: "", cat: "Crime", cap: 3, int: 3, targets: [1] }],
  vs: {}, is_: {}, rs: {}, tx: {}, cd: {}, acc: {}, meetings: [], pois: [],
  ghConfig: { token: "ghp_SHOULD_NEVER_BE_USED", repo: "r", owner: "o", enabled: true },
};

async function instrument(page) {
  const blocked = [];
  const issues = [];
  await page.route("**/*", (route) => {
    const u = route.request().url();
    if (/^(file|data|blob|about):/i.test(u)) return route.continue();
    blocked.push(route.request().method() + " " + u);
    return route.abort();
  });
  await page.addInitScript(() => {
    window.__csp = [];
    document.addEventListener("securitypolicyviolation", (e) => window.__csp.push(e.violatedDirective + " " + e.blockedURI));
  });
  page.on("pageerror", (e) => issues.push("pageerror: " + e.message));
  return { blocked, issues };
}
const csp = (page) => page.evaluate(() => window.__csp);

test("a full tour of the offline app makes no network request and breaks no policy", async ({ page }) => {
  test.setTimeout(60000);
  const { blocked, issues } = await instrument(page);
  await page.addInitScript((d) => { if (!localStorage.getItem("seeded")) { localStorage.setItem("sra-rta-data", JSON.stringify(d)); localStorage.setItem("seeded", "1"); } }, SEED);
  await page.goto(OFFLINE_URL);
  await expect(page.locator(".sentinel-sidebar")).toBeVisible();

  // every tab
  const tabs = await page.locator("button.sni").allInnerTexts();
  expect(tabs.length).toBeGreaterThanOrEqual(14);
  for (const t of tabs) {
    await page.locator("button.sni", { hasText: t.trim() }).first().click();
    await page.waitForTimeout(250);
  }

  // features that normally call out: postcode / crime lookup, map, GitHub test
  await page.locator("button.sni", { hasText: "Crime & Terrorism" }).click();
  const fetchBtn = page.getByRole("button", { name: /Fetch Crime Data|Retry Fetch/ }).first();
  if (await fetchBtn.count()) {
    await fetchBtn.click();
    await expect(page.locator("body")).toContainText(/Network access is disabled/i, { timeout: 8000 });
  }
  await page.locator("button.sni", { hasText: "Settings" }).click();
  await expect(page.locator("body")).toContainText("GitHub back-up is disabled");
  await expect(page.getByRole("button", { name: "Test Connection" })).toHaveCount(0);

  // exports that build files locally
  await page.getByRole("button", { name: /^Export/ }).first().click();
  const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 15000 }), page.getByText(/Word \(\.docx\)/).click().then(() => page.getByRole("button", { name: "Export anyway" }).click({ timeout: 3000 }).catch(() => {}))]);
  expect(dl.suggestedFilename()).toMatch(/\.docx$/);

  // external links are refused and their address is shown instead
  await page.locator("button.sni", { hasText: "Crime & Terrorism" }).click();
  const ext = page.locator('a[href^="http"]').first();
  if (await ext.count()) {
    const popups = [];
    page.on("popup", (p) => popups.push(p.url()));
    await ext.click({ force: true });
    await expect(page.locator("#rta-offline-notice")).toContainText("external links are disabled");
    expect(popups).toEqual([]);
    expect(page.url().startsWith("file:")).toBe(true);
  }

  expect(blocked, "requests that left the page").toEqual([]);
  expect(await csp(page), "Content-Security-Policy violations").toEqual([]);
  expect(issues).toEqual([]);
});

test("every JavaScript route to the network is refused, and the browser policy backs it up", async ({ page }) => {
  const { blocked } = await instrument(page);
  await page.goto(OFFLINE_URL);
  await expect(page.locator(".sentinel-sidebar")).toBeVisible();
  const r = await page.evaluate(async () => {
    const out = {};
    const tryIt = async (k, f) => { try { await f(); out[k] = "allowed"; } catch (e) { out[k] = "refused"; } };
    await tryIt("fetch", () => fetch("https://example.com/x"));
    await tryIt("fetch-protocol-relative", () => fetch("//example.com/x"));
    await tryIt("xhr", () => { const x = new XMLHttpRequest(); x.open("GET", "https://example.com"); });
    await tryIt("websocket", () => new WebSocket("wss://example.com"));
    await tryIt("eventsource", () => new EventSource("https://example.com"));
    out.beacon = navigator.sendBeacon("https://example.com", "x");
    out.share = typeof navigator.share;
    // Not blocked by the shim on purpose: prove the BROWSER blocks these via the policy
    await new Promise((res) => { const i = new Image(); i.onerror = i.onload = res; i.src = "https://example.com/a.png"; });
    await new Promise((res) => { const s = document.createElement("script"); s.onerror = s.onload = res; s.src = "https://example.com/a.js"; document.head.appendChild(s); });
    await new Promise((res) => { const l = document.createElement("link"); l.rel = "stylesheet"; l.onerror = l.onload = res; l.href = "https://example.com/a.css"; document.head.appendChild(l); });
    return { out, csp: window.__csp };
  });
  expect(r.out).toEqual({ fetch: "refused", "fetch-protocol-relative": "refused", xhr: "refused", websocket: "refused", eventsource: "refused", beacon: false, share: "undefined" });
  expect(r.csp.length).toBeGreaterThanOrEqual(3); // img, script, stylesheet all refused by the browser
  expect(blocked, "requests that left the page").toEqual([]);
});

test("work stays in the browser and in saved JSON files: save, wipe, load round-trip", async ({ page }) => {
  const { blocked } = await instrument(page);
  await page.addInitScript((d) => { if (!localStorage.getItem("seeded")) { localStorage.setItem("sra-rta-data", JSON.stringify(d)); localStorage.setItem("seeded", "1"); } }, SEED);
  await page.goto(OFFLINE_URL);
  await expect(page.locator(".sentinel-sidebar")).toBeVisible();

  // browser copy
  await page.waitForTimeout(1200);
  const local = await page.evaluate(() => JSON.parse(localStorage.getItem("sra-rta-data:" + localStorage.getItem("sra-rta-active"))));
  expect(local.ctx.project).toBe("Offline Proof");
  expect(JSON.stringify(local)).not.toContain("SHOULD_NEVER_BE_USED"); // stored GitHub token is not loaded or re-saved offline

  // JSON file
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /^Save$|Save/ }).first().click()]);
  const file = path.join(require("os").tmpdir(), "rta-roundtrip-" + Date.now() + ".json");
  await dl.saveAs(file);
  const saved = JSON.parse(fs.readFileSync(file, "utf8"));
  expect(saved.ctx.project).toBe("Offline Proof");
  expect(JSON.stringify(saved)).not.toMatch(/ghp_|"token"/);

  // wipe the browser, reload, load the file back
  await page.evaluate(() => localStorage.clear());
  await page.addInitScript(() => localStorage.setItem("seeded", "1"));
  await page.reload();
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: /^Load$|Load/ }).first().click()]);
  await chooser.setFiles(file);
  await expect(page.locator(".sentinel-header, header, .sentinel-main").first()).toBeVisible();
  await expect.poll(() => page.evaluate(() => { try { return JSON.parse(localStorage.getItem("sra-rta-data:" + localStorage.getItem("sra-rta-active"))).ctx.project; } catch (e) { return null; } }), { timeout: 8000 }).toBe("Offline Proof");
  fs.unlinkSync(file);
  expect(blocked).toEqual([]);
});
