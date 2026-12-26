// The hosted app (dist/) must open with no signal after a single visit, presets included,
// and must not need any other site to start.
const { test, expect } = require("@playwright/test");
const { execFileSync } = require("child_process");
const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");

const root = path.join(__dirname, "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
let out;

test.beforeAll(() => {
  out = fs.mkdtempSync(path.join(os.tmpdir(), "rta-"));
  execFileSync("node", ["build.js"], { cwd: root, stdio: "ignore", env: { ...process.env, RTA_OUT: out } });
}, 120000);
test.afterAll(() => fs.rmSync(out, { recursive: true, force: true }));

function serve() {
  const server = http.createServer((req, res) => {
    const p = req.url.split("?")[0];
    if (p === "/api/db") return require("../api/db.js")(req, { setHeader() {}, json(o) { res.writeHead(200, { "Content-Type": "application/json" }); res.end(JSON.stringify(o)); } });
    const file = path.join(out, "dist", p === "/" ? "index.html" : path.normalize(p));
    if (p.startsWith("/api/") || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
    res.end(fs.readFileSync(file));
  });
  return new Promise((ok) => server.listen(0, "127.0.0.1", () => ok(server)));
}

test("opens with no signal after one visit, with its presets", async ({ page, context }) => {
  test.setTimeout(60000);
  const server = await serve();
  const url = `http://127.0.0.1:${server.address().port}/`;
  const elsewhere = [];
  await context.route((u) => u.origin !== new URL(url).origin && /^http/.test(u.protocol), (route) => {
    if (["script", "stylesheet", "font"].includes(route.request().resourceType())) elsewhere.push(route.request().url());
    return route.abort();
  });

  await page.goto(url);
  await expect(page.getByText("What type of development are you assessing?")).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);
  expect(elsewhere).toEqual([]);

  server.closeAllConnections();
  await new Promise((ok) => server.close(ok));
  await context.setOffline(true);
  await page.goto(url);
  await expect(page.locator(".sentinel-sidebar")).toBeVisible();
  await expect(page.getByText("Reference libraries could not be loaded")).toHaveCount(0);
  await expect(page.getByText("What type of development are you assessing?")).toBeVisible();
  await page.getByText("Residential", { exact: true }).first().click();
  expect(await page.evaluate(() => typeof L.map)).toBe("function");
  expect(await page.evaluate(() => document.fonts.load("600 16px 'Inter Tight'").then((f) => f.length))).toBeGreaterThan(0);
});
