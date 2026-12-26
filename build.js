const fs = require('fs');
const path = require('path');
const JavaScriptObfuscator = require('javascript-obfuscator');

let html = fs.readFileSync('index.html', 'utf8');

// NOTE: no secret is ever injected into the client bundle. Anything placed in
// browser JavaScript is readable by every visitor, so the app ships no credentials.

// Match inline <script> blocks only (not those with src=)
const result = html.replace(/<script(?!\s+src=)([^>]*)>([\s\S]*?)<\/script>/g, function(match, attrs, code) {
  if (!code || code.trim().length === 0) return match;
  try {
    const obfuscated = JavaScriptObfuscator.obfuscate(code, {
      target: 'browser',
      compact: true,
      controlFlowFlattening: false,
      deadCodeInjection: false,
      debugProtection: false,
      disableConsoleOutput: false,
      identifierNamesGenerator: 'hexadecimal',
      renameGlobals: false,
      rotateStringArray: true,
      selfDefending: false,
      shuffleStringArray: true,
      splitStrings: false,
      stringArray: true,
      stringArrayEncoding: ['base64'],
      stringArrayCallsTransform: true,
      stringArrayThreshold: 0.8,
      transformObjectKeys: false,
      unicodeEscapeSequence: false
    });
    return '<script' + attrs + '>' + obfuscated.getObfuscatedCode() + '</script>';
  } catch (e) {
    console.warn('Obfuscation failed, using original:', e.message);
    return match;
  }
});

// Where the two builds go. The tests use folders of their own, so runs side by side never clash.
const DIST = path.join(process.env.RTA_OUT || '.', 'dist');
const DIST_OFFLINE = path.join(process.env.RTA_OUT || '.', 'dist-offline');

function swap(h, re, replacement, label) {
  if (!re.test(h)) throw new Error('Build: could not find ' + label + ' in index.html');
  return h.replace(re, () => replacement);
}
const TAGS = {
  react: /<script src="https:\/\/cdnjs[^"]*react\.production\.min\.js"><\/script>/,
  reactDom: /<script src="https:\/\/cdnjs[^"]*react-dom\.production\.min\.js"><\/script>/,
  fonts: /<link href="https:\/\/fonts\.googleapis\.com[^>]*>/,
  leafletCss: /<link rel="stylesheet" href="https:\/\/unpkg\.com\/leaflet[^>]*>/,
  leaflet: /<script src="https:\/\/unpkg\.com\/leaflet[^"]*"><\/script>/
};
const FONTS = [
  ['inter-tight', 'Inter Tight', [400, 500, 600, 700]],
  ['jetbrains-mono', 'JetBrains Mono', [400, 500, 600]]
];

// ── Libraries and fonts served by the app itself ───────────────────────────
// The hosted app must open with no signal after a single visit, so nothing it
// needs to start may come from another site. index.html keeps the public
// addresses, because the versioned copies are opened from disk.
const vendor = [];
function serve(from, to) {
  const out = path.join(DIST, 'vendor', to);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.copyFileSync(path.join('node_modules', from), out);
  vendor.push('/vendor/' + to);
  return '/vendor/' + to;
}
function buildHosted(h) {
  h = swap(h, TAGS.react, '<script>window.__RTA_VENDOR__="/vendor/"</script><script src="' + serve('react/umd/react.production.min.js', 'react.js') + '"></script>', 'React tag');
  h = swap(h, TAGS.reactDom, '<script src="' + serve('react-dom/umd/react-dom.production.min.js', 'react-dom.js') + '"></script>', 'ReactDOM tag');
  const faces = FONTS.flatMap(([pkg, fam, weights]) => weights.map((w) => {
    const file = `${pkg}-latin-${w}-normal.woff2`;
    return `@font-face{font-family:'${fam}';font-style:normal;font-weight:${w};font-display:swap;` +
      `src:url(${serve(`@fontsource/${pkg}/files/${file}`, 'fonts/' + file)}) format('woff2')}`;
  }));
  h = swap(h, TAGS.fonts, '<style>' + faces.join('') + '</style>', 'Google Fonts link');
  h = swap(h, TAGS.leafletCss, '<link rel="stylesheet" href="' + serve('leaflet/dist/leaflet.css', 'leaflet/leaflet.css') + '">', 'Leaflet CSS');
  h = swap(h, TAGS.leaflet, '<script src="' + serve('leaflet/dist/leaflet.js', 'leaflet/leaflet.js') + '"></script>', 'Leaflet JS');
  for (const image of fs.readdirSync('node_modules/leaflet/dist/images')) serve('leaflet/dist/images/' + image, 'leaflet/images/' + image);
  serve('html2canvas/dist/html2canvas.min.js', 'html2canvas.min.js');
  const remote = h.match(/<(?:script|link)\b[^>]*\b(?:src|href)="https?:[^"]*"/g);
  if (remote) throw new Error('Build: the hosted page still loads from other sites: ' + remote.join(' | '));
  return h;
}
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });
fs.writeFileSync(path.join(DIST, 'index.html'), buildHosted(result));

// PWA assets — Vercel serves dist/, so the manifest, service worker and icons
// have to be copied across or they 404 in production. The service worker is
// stamped with the app version so each release gets a fresh cache.
const version = (html.match(/const VERSION="([\d.]+)"/) || [])[1] || 'dev';
fs.copyFileSync('manifest.webmanifest', path.join(DIST, 'manifest.webmanifest'));
fs.writeFileSync(
  path.join(DIST, 'sw.js'),
  fs.readFileSync('sw.js', 'utf8').replaceAll('__APP_VERSION__', version).replace('/*__VENDOR__*/', () => vendor.map((u) => JSON.stringify(u)).join(', '))
);
fs.mkdirSync(path.join(DIST, 'icons'), { recursive: true });
for (const icon of fs.readdirSync('icons')) {
  fs.copyFileSync(path.join('icons', icon), path.join(DIST, 'icons', icon));
}

// ── Offline build ──────────────────────────────────────────────────────────
// One self-contained HTML file: React, Leaflet, html2canvas, JSZip and the
// fonts are inlined, /api/* is answered from bundled data (offline-shim.js),
// and Word export produces a real .docx. Written to dist-offline/, NOT dist/,
// so it is never deployed — it embeds the reference libraries that the online
// app only serves to authenticated users via /api/db.
function buildOffline(appHtml) {
  const nm = (p) => fs.readFileSync(path.join('node_modules', p), 'utf8');
  const safeJs = (code) => code.replace(/<\/script/gi, '<\\/script');
  const b64 = (p) => fs.readFileSync(path.join('node_modules', p)).toString('base64');

  // Bundled data for the shim, loaded from the serverless function sources.
  const db = JSON.parse(JSON.stringify((() => {
    let out;
    require('./api/db.js')({}, { setHeader() {}, json(o) { out = o; } });
    return out;
  })()));
  const bundle = { db, martynsLaw: require('./api/_martyns-law-data.js') };

  // Fonts (latin subset) as data URIs
  const faces = [];
  for (const [pkg, fam, ws] of FONTS) {
    for (const w of ws) {
      faces.push(`@font-face{font-family:'${fam}';font-style:normal;font-weight:${w};font-display:swap;` +
        `src:url(data:font/woff2;base64,${b64(`@fontsource/${pkg}/files/${pkg}-latin-${w}-normal.woff2`)}) format('woff2')}`);
    }
  }

  // Leaflet CSS with its images inlined
  const leafletCss = nm('leaflet/dist/leaflet.css').replace(/url\((['"]?)images\/([^)'"]+)\1\)/g, (m, q, f) =>
    `url(data:image/png;base64,${b64('leaflet/dist/images/' + f)})`);

  const inlineScript = (code) => '<script>' + safeJs(code) + '</script>';
  const shim = '<script>window.__RTA_BUNDLE__=' + JSON.stringify(bundle).replace(/</g, '\\u003c') + ';</script>' +
    inlineScript(fs.readFileSync('offline-shim.js', 'utf8'));

  let h = appHtml;
  h = swap(h, TAGS.react, shim + inlineScript(nm('react/umd/react.production.min.js')), 'React tag');
  h = swap(h, TAGS.reactDom, inlineScript(nm('react-dom/umd/react-dom.production.min.js')), 'ReactDOM tag');
  h = swap(h, TAGS.fonts, '<style>' + faces.join('') + '</style>', 'Google Fonts link');
  h = swap(h, TAGS.leafletCss, '<style>' + leafletCss + '</style>', 'Leaflet CSS');
  h = swap(h, TAGS.leaflet, inlineScript(nm('leaflet/dist/leaflet.js')) + inlineScript(nm('jszip/dist/jszip.min.js')) + inlineScript(nm('html2canvas/dist/html2canvas.min.js')), 'Leaflet JS');
  // No manifest / service worker / absolute icon links for a file:// document
  h = h.replace(/<link rel="manifest"[^>]*>\n?/, '');
  h = h.replace(/<link rel="(icon|apple-touch-icon)" href="\/icons[^>]*>\n?/g, '');
  h = h.replace('navigator.serviceWorker.register("/sw.js")', 'Promise.resolve()');

  // Browser-enforced network lockout. Even if some code path slipped past the
  // shim, the browser itself refuses any request that is not data:/blob:.
  const csp = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; " +
    "font-src data:; connect-src data: blob:; media-src data: blob:; object-src 'none'; frame-src 'none'; " +
    "worker-src 'none'; manifest-src 'none'; form-action 'none'; base-uri 'none'";
  h = swap(h, /<meta charset="UTF-8">/, '<meta charset="UTF-8"><meta http-equiv="Content-Security-Policy" content="' + csp + '">', 'charset meta');

  // Build-time proof: no remote resource of any kind is referenced by the markup.
  const remoteRes = h.match(/<(?:script|img|iframe|source|video|audio|embed|object|form)\b[^>]*\b(?:src|action|data)="(?:https?:)?\/\/[^"]*"|<link\b[^>]*\bhref="(?:https?:)?\/\/[^"]*"|@import|url\(\s*['"]?https?:/gi);
  if (remoteRes) throw new Error('Offline build: remote resources referenced: ' + remoteRes.slice(0, 5).join(' | '));
  if (!/Content-Security-Policy/.test(h)) throw new Error('Offline build: CSP missing');

  const leftover = h.match(/(?:src|href)="https?:\/\/(?:cdnjs|unpkg|fonts\.googleapis)[^"]*"/g);
  if (leftover) throw new Error('Offline build: external resources remain: ' + leftover.join(', '));

  fs.mkdirSync(DIST_OFFLINE, { recursive: true });
  const out = path.join(DIST_OFFLINE, `Risk-Threat-Assessment-Tool-v${version}-offline.html`);
  fs.writeFileSync(out, h);
  return out;
}
const offlineOut = buildOffline(result);
console.log(`Offline build written to ${offlineOut}`);

console.log(`Build complete — obfuscated output written to ${path.join(DIST, 'index.html')} (PWA v${version})`);
