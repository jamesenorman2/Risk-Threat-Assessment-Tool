// Serve the CDN libraries the app loads (React, ReactDOM, Leaflet, html2canvas)
// from node_modules, so tests are hermetic: no dependence on cdnjs/unpkg being
// reachable (CI flakiness, sandboxes with a network allow-list). Pinned to the
// same versions index.html requests; falls through to the network if absent.
const fs = require("fs");
const path = require("path");

const nm = (p) => path.join(__dirname, "..", "node_modules", p);
const FILES = [
  [/cdnjs\.cloudflare\.com\/ajax\/libs\/react\/[^/]+\/umd\/react\.production/, "react/umd/react.production.min.js", "text/javascript"],
  [/cdnjs\.cloudflare\.com\/ajax\/libs\/react-dom\/[^/]+\/umd\/react-dom\.production/, "react-dom/umd/react-dom.production.min.js", "text/javascript"],
  [/cdnjs\.cloudflare\.com\/ajax\/libs\/html2canvas\//, "html2canvas/dist/html2canvas.min.js", "text/javascript"],
  [/unpkg\.com\/leaflet@[^/]+\/dist\/leaflet\.js/, "leaflet/dist/leaflet.js", "text/javascript"],
  [/unpkg\.com\/leaflet@[^/]+\/dist\/leaflet\.css/, "leaflet/dist/leaflet.css", "text/css"],
];

function install(test) {
  test.beforeEach(async ({ page }) => {
    await page.route(/^https:\/\/(cdnjs\.cloudflare\.com|unpkg\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)\//, (route) => {
      const url = route.request().url();
      if (/fonts\.(googleapis|gstatic)\.com/.test(url)) {
        return route.fulfill({ status: 200, contentType: "text/css", body: "" });
      }
      for (const [re, file, type] of FILES) {
        if (re.test(url) && fs.existsSync(nm(file))) {
          return route.fulfill({ status: 200, contentType: type, body: fs.readFileSync(nm(file)) });
        }
      }
      return route.continue();
    });
  });
}

module.exports = { install };
