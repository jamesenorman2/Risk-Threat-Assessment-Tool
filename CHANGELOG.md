# Changelog

All notable changes to the Risk & Threat Assessment Tool are recorded here.

---

## v2.077 — 2026-12-26

**Opens with no signal after one visit**
- The hosted app now carries its own copies of the libraries and fonts it needs, instead of
  fetching them from other sites. Before, it came up blank offline if it had only been opened once
- The reference libraries behind the presets are saved on the device too, so presets work offline
- Still needs a connection: map backgrounds, the live threat level and the Martyn's Law check

---

## v2.076 — 2026-12-24

**Earlier landmark attacks added**
- 30 attacks from 1979 to 2019, UK and overseas (including the Saudi compound, consulate and oil
  facility attacks), each checked against a public source
- Hidden to start with: the list still opens on 2020 onwards. "Show earlier attacks" or
  From: "All years" brings them in, and the choice is saved with the assessment
- One 2023 entry added: the Galaxy Leader hijacking in the Red Sea

---

## v2.075 — 2026-12-23

**Significant Incidents & Plots rebuilt**
- 55 sourced incidents from January 2020 onwards: 29 in the UK and 26 overseas
- Filter by incident type (one or several), UK / overseas, classification and start year, plus
  "relevant to this asset type only" when an asset preset is active. The filter is saved with the
  assessment, and the filter in force is printed above the table so captures show it
- Each entry has a classification (terrorism, state-linked / conflict, not terrorism, unconfirmed),
  a source link, and a warning where proceedings or investigations were still open at last review
- Sites outside the UK now see the list too, with incidents in their own country first
- The list shows its last-reviewed date and warns once that is more than six months old

**Corrections to the old list**
- Southport was dated November 2024; it was 29 July 2024, and it was not declared terrorism
- Liverpool Women's Hospital was dated September 2021; it was 14 November 2021
- Removed "School attack attempt, Essex, Sep 2023": no source could be found for it
- Removed undated or generic rows (trends, unspecified arrests) that were not specific incidents

**Checks**
- `tests/incidents.spec.js` fails if an entry is before 2020, has an invalid date, type or
  classification, is duplicated, or has no source link

---

## v2.074 — 2026-12-22

**Screen capture fixed**
- Impact (and any screen whose cards were flagged "hide when capturing") produced a blank white
  image while still saying "captured" — the cards are now part of the capture
- A blank result is detected and reported instead of being copied
- The 5000 px height cut-off is gone: the capture scale adapts so a tall screen is whole
- If the clipboard is refused, the image downloads as a PNG instead of opening a pop-up

**No client data stored online**
- GitHub back-up of assessments is switched off (`NO_CLOUD`): nothing is uploaded, the browse/load
  path is inert, and the Settings card is replaced by a note
- The GitHub token is no longer kept in the browser autosave; an old one is dropped on next save
- Work lives in the browser and in the JSON files the user saves. Word export via `/api/report`
  is rendered in memory and not kept

---

## v2.073 — 2026-12-22

**Offline build is network-proof**
- The offline file carries a Content-Security-Policy that makes the browser itself refuse
  every request, script, image, font, stylesheet, frame and form post that is not local
- The shim also refuses fetch, XMLHttpRequest, WebSocket, EventSource, sendBeacon, workers and
  the OS share sheet in JavaScript, with a clear "Network access is disabled" message
- External links and `window.open` to web addresses are blocked and the address is shown so it
  can be copied; map tiles are not requested (blank grid); GitHub back-up is disabled and a
  stored token is never loaded or re-saved; the threat-level fallback is labelled "not live"
- The build fails if the markup references any remote resource
- New `tests/offline-network.spec.js` traps every non-local request and every policy
  violation during a full tour of the app, and checks the save / wipe / load JSON round-trip

---

## v2.072 — 2026-12-22

**Audit fixes: data integrity, risk engine, save safety, contrast**
- **Fixed: deleting a threat left its scores behind and the next new threat inherited
  them.** Delete now removes vulnerability, impact, controls, treatment, residual,
  ALARP text, measures and POI links; new threat ids never collide with leftover data
- **Fixed: Quick-fill threat presets crashed** on the tiered preset format; they now load
  the Recommended tier and re-key measures, justifications and comments so nothing
  attaches to the wrong threat. Clear All now clears all threat-keyed data
- Suggested-threat ids are sequential (were floating-point)
- One shared risk engine (`computeRiskCore`) now serves the live register and the
  assessment compare; the maths is unchanged
- Residual rating higher than inherent is flagged on the register and in the pre-export check
- Failed browser saves are reported (banner + toast) instead of showing "Auto-saved";
  leaving the page while unsaved is warned; persistent storage is requested;
  a failed reference-library load is announced
- New "Apply one measure to many threats" panel on Treatments & Residual Risk
- Add-threat list stays open so several threats can be added in a row
- Contrast: High rating colour now 5.1:1 (was 4.3:1); grey hint text 4.8:1 (was 2.6:1);
  smallest UI text raised from 8px to 10px; visible keyboard focus on all controls;
  delete buttons labelled for screen readers
- Fixed "undefined threats" on the setup wizard cards
- Existing Controls tab now says what controls do and do not affect
- Threat names are HTML-escaped in all copy-to-Word tables
- Tests: shared CDN stub (tests run without internet), new regression spec; 24/24 pass

---

## v2.071 — 2026-11-26

**Offline build now versioned automatically**
- The post-commit hook (`.claude/hooks/snapshot.sh`) now also runs the build and saves
  `offline-releases/Risk-Threat-Assessment-Tool-vX.XXX-offline.html` for every version;
  earlier versions are kept, never overwritten
- `dist-offline/` is now a git-ignored scratch folder

---

## v2.070 — 2026-11-25

**Standalone offline build**
- `npm run build` now also writes `dist-offline/Risk-Threat-Assessment-Tool-vX.XXX-offline.html`:
  one self-contained file with React, Leaflet, html2canvas, JSZip and fonts inlined
- `/api/db` and `/api/martyns-law` are answered from bundled data (`offline-shim.js`);
  live threat level, postcode, crime data and map tiles need a connection and fall back gracefully
- Word export in the offline build produces a native `.docx` (headings, tables, header,
  page-numbered footer) instead of Word-flavoured HTML. The online build is unchanged
- The offline file is kept out of `dist/` so it is never deployed

---

## v2.069 — 2026-11-17

**Security hardening, new risk matrix look, new icons**
- Back-ups to GitHub are now refused unless the repository is confirmed
  **private**. Public, not found, offline or rate-limited all block the upload
  (fail closed), and the Settings page says so
- The print/HTML report window can no longer run script, and untrusted values
  from a loaded assessment file are escaped before being written into it
- No shared password is shipped to the browser any more: `build.js` no longer
  embeds an environment variable into the client bundle, and `/api/db` and
  `/api/report` no longer depend on one
- `/api/report` caps the request size, returns only a generic error, and no
  longer discloses the runtime version. It remains stateless: the report is
  built in memory and nothing is stored or logged
- Report generation dependency Pillow upgraded 10.4.0 -> 13.0.0 (clears the
  published advisories); verified to produce an identical report
- Risk matrix restyled: black panel, rounded tiles in the new green / olive /
  amber / orange / red scheme, black-circle white-outline threat markers and a
  colour legend. The same palette now drives the rating badges and the Excel
  export. Rating logic is unchanged
- Threat numbers are now **T1, T2 …** everywhere (the matrix and risk register
  previously used R1, R2 for the same items) and shown in purple
- New app icons and favicon: white bar graphs on a pure black background with a
  white outline (maskable variant keeps everything inside the safe zone)
- Tests: new security spec (print-window injection, private-only back-ups,
  fail-closed behaviour, no secrets in the bundle)

## v2.067 — 2026-11-16

**Martyn's Law: live status that keeps itself current**
- New card on the Crime & Terrorism tab (UK assessments) showing where the
  Terrorism (Protection of Premises) Act 2025 stands: status, in-force
  provisions with dates, the standard (200–799) and enhanced (800+) duties
  and penalties, what is still to come, and sources. Hospital and health
  care assessments also get a healthcare box (Schedule 1 para 10, who the
  responsible person is, campuses, mixed-use premises)
- Content was verified against the Act and its statutory instruments on
  legislation.gov.uk rather than commentary. Key finding: the Act is only
  **partly in force** — section 27 (guidance, 10 April 2026) and the SIA
  guidance powers (15 June 2026). The premises duties have **no
  commencement date yet**; spring 2027 is a reported expectation and is
  labelled as such. Four statutory instruments exist, including the
  Principal Use of Premises Regulations (in force 15 October 2026)
- New `/api/martyns-law` endpoint checks legislation.gov.uk (new
  commencement regulations) and the GOV.UK Content API (updates to the Home
  Office guidance) and compares them with the reviewed content in
  `api/_martyns-law-data.js`. When they differ the card shows a red warning
  naming exactly what changed. Re-checked every 6 hours while the app is
  open, edge-cached for an hour. The request carries no assessment data
- A source being down never raises a false alarm, and the last good check is
  kept so an offline or installed copy still shows the card (labelled Offline)
- New daily GitHub Action (`martyns-law-watch.yml`) runs the same check and
  opens or updates an issue when the official position changes, so the
  reviewed content gets updated rather than silently going stale
- The healthcare SBD item no longer hard-codes a commencement date; it points
  to the live card
- GOV.UK could not be reached from the development sandbox, so the GOV.UK half
  of the check was tested against mocked responses; the legislation.gov.uk
  half was tested live. The Action's first run in CI will exercise GOV.UK
  for real — check it opens no spurious issue
- Tests: 9 new (live-check logic and the card, including drift, failure and
  offline states)

## v2.066 — 2026-08-26

**Removed the login prompt**
- Deleted `middleware.js`. The app no longer sits behind Basic Auth /
  `APP_PASSWORD` — it's reachable without a login prompt or session cookie
- Dropped the now-pointless `crossorigin="use-credentials"` from the manifest
  `<link>` in `index.html`, and the matching assertion/comment in the PWA
  smoke test
- `/api/db` and `/api/report` are unaffected — they still self-gate on
  `x-api-key` only when `APP_PASSWORD` is set as a Vercel env var; unset it
  there too if you want those fully open as well

## v2.065 — 2026-08-26

**Installable as an app (PWA)**
- Added `manifest.webmanifest` (standalone display, navy theme, start_url `/`)
  and an icon set generated from the RTA mark — 192px, 512px, a maskable
  512px for Android adaptive icons, an Apple touch icon and an SVG favicon
  (the app had no favicon at all before)
- Added `sw.js`, a service worker registered at the site root. Page loads are
  network-first so a new release is picked up immediately, with the cached
  shell served when there's no connection; the CDN libraries the app depends
  on (React, Leaflet, web fonts) are cached separately so an installed copy
  starts up offline. `/api/*` is never cached
- The service worker cache name is stamped with the app version at build time,
  so every release lands in a fresh cache and the previous one is deleted on
  activate
- `build.js` now copies the manifest, service worker and icons into `dist/` —
  Vercel serves that directory, so they would otherwise 404 in production
- `middleware.js` lets `/manifest.webmanifest`, `/sw.js` and `/icons/*` through
  without Basic Auth. The browser fetches these outside the page's credential
  context, and they hold no assessment data; the app itself stays gated. The
  manifest link also carries `crossorigin="use-credentials"` so it resolves
  correctly behind the password
- Added an **Install** button to the toolbar, shown only while the browser is
  offering an install prompt and hidden once installed
- iOS/Android meta tags added (apple-touch-icon, standalone capability, status
  bar style, app title "RTA")
- Service worker registration is skipped when the page is opened from disk, so
  the standalone versioned HTML build is unaffected
- The smoke-test static server now serves the real files from the repo root
  instead of index.html for every request, and a new smoke test covers the
  manifest, the icon set against Chrome's install criteria, and that the
  service worker registers and takes control of the page

## v2.064 — 2026-08-24

**Secured by Design content verified and corrected (residential / commercial / hospitals)**
- The SBD tab cited guide editions that do not exist: "Residential 2025",
  "Commercial 2026", "SBD Homes Guide 2024/25" and "SBD Commercial Guide
  2024/26". The current published guides are **Homes 2023** (applies to SBD
  applications made after 1 March 2023, replacing Homes 2019) and
  **Commercial 2023**; **New Schools 2014** is still current and unchanged.
  All guide labels and the section intro now name the real editions
- Added a "Which guide applies" note to each development type covering scope,
  award structure and companion guides — including that specialist, supported
  and extra-care housing is covered by the SBD Specialist & Supported Housing
  guide alongside Homes 2023, and that Commercial 2023 is the first SBD guide
  split into Gold / Silver / Bronze award gradations (agreed with the DOCO at
  design stage). The note is included in the Copy to Word export
- New **Healthcare / Hospitals** development type. SBD publishes no separate
  hospital guide — healthcare is assessed under Commercial 2023 as a "public
  service building" — so this type carries the full Commercial requirement set
  plus two clearly-labelled healthcare overlay sections (site/entrance/public
  interface, and clinical & high-risk areas: maternity infant tagging, ED,
  mental health, controlled drugs, pharmacy, radioactive sources, lockdown).
  The overlay is flagged as sector good practice, not verbatim SBD clauses
- The SBD type now auto-selects Healthcare when the development type preset is
  a hospital, clinic or other healthcare asset (previously fell through to
  Commercial with no healthcare content)
- Removed two incorrect "SBD Gold award" claims from the residential
  checklist: the SBD Homes award has no Gold/Silver/Bronze gradations. Both
  items are now framed as risk-assessment-led enhancements
- Clarified the PAS 24 position: PAS 24:2022+A1:2024 is the current issue and
  certification to the unamended PAS 24:2022 stays acceptable through the
  transition running to January 2027

## v2.063 — 2026-08-02
**Fix stale UK terrorism threat level (JTAC/MI5)**
- The live threat-level fetch on the Crime & Terrorism tab ran entirely in
  the browser, straight to mi5.gov.uk (blocked by CORS) then a chain of
  public CORS proxies that are frequently rate-limited or down — in
  practice it silently fell through every attempt and always displayed the
  hardcoded "SUBSTANTIAL" cached fallback, regardless of the real current
  level
- Added `/api/threat-level`, a Vercel serverless function that scrapes
  MI5's threat-levels page server-side (no browser CORS involved) with a
  short edge cache; the client now calls this same-origin endpoint first
  and only falls back to the old client-side chain if it's unreachable
- The level now auto-refreshes every 5 minutes in the background so it
  updates live without a manual refresh click
- Updated the last-resort cached fallback from SUBSTANTIAL to SEVERE to
  reflect the current published level

## v2.062 — 2026-07-19
**Assessment compare/diff (backlog #6)**
- New "Compare assessments" tool in the toolbar ⋯ menu: load two saved
  assessment JSON files (or use the current working assessment for either
  slot) and see per-threat risk deltas — pre/post design change or
  year-on-year review
- Risks are matched by threat name and scored with the same maths as the
  live app (`computeRisksFromSave`), covering pre-mitigation and residual
  ratings; the table shows A/B ratings with L×I, ▲/▼ deltas, and flags
  threats that are new in or removed from the comparison assessment
- Summary chips count risen / fallen / unchanged / new / removed risks;
  "Copy to Word" exports the comparison as a colour-coded table

## v2.061 — 2026-07-19
**Offline crime-data snapshot (backlog #12)**
- Fetched Police.uk crime analysis is now stored inside the saved assessment
  (`crimeSnapshot`: processed data with map points capped at 2000, plus
  postcode/lat/lng/period and a capture date), so reports are reproducible
  after Police.uk's monthly data changes
- Restored automatically on file load, GitHub back-up load, and assessment
  switching; loading an assessment without a snapshot clears any displayed
  crime data from the previous assessment
- An amber banner marks restored snapshots with the capture date and offers
  one-click "Refetch live data"; period re-slicing buttons are hidden for
  snapshots (they need the raw fetch) with an explanatory toast
- Autosave falls back to writing without the snapshot if browser storage is
  full, so a large crime dataset can never block saving assessment work

## v2.060 — 2026-07-19
**Treatment prioritisation & roadmap (backlog #7)**
- Each recorded treatment measure can now carry an indicative cost (£/££/£££)
  and effort (Low/Medium/High), set via compact dropdowns on the measure rows
  in the Treatment Summary tab; stored per unique measure (`measureMeta`) and
  persisted through save/load, autosave, undo/redo and assessment switching
- New "Treatment Roadmap" in the Treatment Summary tab classifies unique
  measures into Quick Wins (low effort, ≤ medium cost), Planned, and
  Long-Term (high cost or effort) delivery horizons, each sorted by the
  highest pre-mitigation rating among the threats the measure addresses;
  unclassified measures are flagged
- The roadmap tables are included in the full Word export and the Treatment
  Summary "Copy to Word" output

## v2.059 — 2026-07-19
**Executive summary auto-draft (backlog #8)**
- New `buildExecNarrative()` generates a narrative executive summary from the
  assessment data: introduction (project, site, client, assessor, stage),
  threat profile with Design Basis Threats, pre-mitigation risk profile with
  headline risks, local crime context (Police.uk totals, top categories and
  trend — or manual non-UK crime stats), treatment strategy and residual-risk
  position including ALARP justification coverage, POI count, and a
  standards/methodology closing line
- Dashboard tab shows the draft in an "Executive Summary (auto-draft)" card
  with a "Copy text" button; the draft updates live as the assessment changes
- Word export gains an "Executive Summary" section after the cover page, and
  the Dashboard "Copy to Word" output includes the narrative

## v2.058 — 2026-07-12
**Assessment manager: rename-in-list + search/filter (backlog #2 follow-up)**
- Each entry in the "Assessments" list now has a rename (✎) button — edits the
  name inline, persists to the assessment index and (for the active
  assessment) `ctx.project`, or to the stored data blob for background
  assessments so the name doesn't revert on next autosave
- A search box appears above the list once there are more than 5 stored
  assessments, filtering by name or client as you type

## v2.057 — 2026-07-05
**Non-UK mode: finish the remaining items (backlog #13)**
- The MI5/JTAC "UK Terrorism Context" panel (threat level + incident list) is
  UK-specific and was previously shown regardless of country. It's now gated
  to `country === "United Kingdom"`; non-UK assessments instead see an
  "International Terrorism & Security Context" panel that surfaces the
  manually-entered crime & security context and a pointer to consult the
  relevant national security agency
- Added optional structured crime category counts (category + count rows)
  to the non-UK manual entry — renders as a bar chart in-app and as a table
  in the Word/Excel/print exports, so non-UK sites can get a category chart
  like UK sites get from Police.uk
- Added an advisory note when a UK postcode looks Scottish (Police.uk has no
  Police Scotland coverage — England/Wales/NI only), so assessors know the
  crime figures may be incomplete for that site

## v2.056 — 2026-06-28
**Overseas sites: crime context now reaches the reports (backlog #13, partial)**
- The manual "Crime & security context" entered for non-UK sites on the Crime & Terrorism tab is now included in the Word export, Excel export and Print report — previously it was captured but never exported

## v2.055 — 2026-06-28
**Fix: smoke-test CI failures (false positives, not a real regression)**
- The "Smoke tests" GitHub Action was failing on every run (including the
  v2.053 run that introduced it, before any v2.054 changes). Root cause:
  `index.html`'s `fetchThreatLevel()` makes a best-effort live fetch to
  mi5.gov.uk for the national threat level banner; mi5.gov.uk sends no CORS
  headers, so the browser logs a console error for the blocked cross-origin
  request even though the app's own try/catch handles the rejection and
  falls back to a cached value. `tests/smoke.spec.js` treats any console
  error as a failure, so this expected browser-level CORS logging — only
  visible with full internet access, as real CI has — failed all three
  tests
- `tests/smoke.spec.js` now mocks the mi5.gov.uk endpoint via
  `page.route()` with a fulfilled response (CORS header + matching
  "THREAT LEVEL IS SUBSTANTIAL" body) so the live-fetch resolves cleanly on
  the first request instead of hitting real external CORS policy
- No application code changed; this is a test-only fix

## v2.054 — 2026-06-28
**Reviewer workflow — per-risk comments + section sign-off status (backlog #5)**
- Risk Register rows now have a "Notes" column with a comment thread per
  risk (author + timestamp, taken from the Assessor field in Context);
  comments expand inline and persist with the assessment
- Added a "Status:" control (Draft → Reviewed → Issued) to the Risk
  Register, Treatments & Residual Risk, and Treatment Summary tab headers,
  recording who set the status and when
- Both are wired into autosave, undo/redo, multi-assessment switching, and
  JSON file save/load, following the same pattern as the existing
  `residualJustifications` per-risk state

## v2.053 — 2026-06-28
**Automated smoke tests + CI (backlog #19, partial)**
- Added a Playwright smoke test suite (`tests/`) that loads the app, walks
  every sidebar tab checking for console/page errors, and adds an asset on
  the Assets tab — a basic regression net for the single 7,800+ line
  `index.html`
- Added a GitHub Action (`.github/workflows/smoke-tests.yml`) that runs the
  suite on every push to `main` and every pull request
- `npm test` runs the suite locally (serves `index.html` via a tiny static
  server, no build step required)
- Backfilled changelog/todo bookkeeping for backlog items #4, #9, #16, #17
  and #20, which had shipped in earlier sessions but weren't marked done

## v2.052 — 2026-06-21
**Undo/redo (Ctrl+Z) for the working assessment (backlog #3)**
- Scoring grids are click-heavy and a stray click on a score bar or "Clear
  All" was destructive with no way back. Adds a debounced history stack
  (settles ~600ms after the last change, so a burst of clicks collapses into
  one undo step) covering context, assets, threats, all scoring objects,
  meetings, POIs, treatment/residual data, threat/treatment DB and SBD
  compliance
- Ctrl+Z undoes, Ctrl+Y or Ctrl+Shift+Z redoes; skipped while focus is in a
  text input/textarea/select so native field-level undo still works
- New toolbar Undo/Redo buttons next to Duplicate, disabled when there's
  nothing to undo/redo
- History resets on assessment switch/load/duplicate so you can never undo
  into a different assessment's data

## v2.051 — 2026-06-16
**In-app help tooltips for methodology terms (backlog #20)**
- Added small "?" tooltip buttons next to TA, DBT, ALARP, Likelihood and Capability/Intent wherever they appear as column headers or field labels (Threats, Vulnerability, Risk Register, Residual Risk, Dashboard) — click to see a plain-language definition, with a link through to the Methodology tab
- Aimed at less-experienced assessors who don't already know the HB167 abbreviations; existing collapsible section help-boxes are unchanged

## v2.050 — 2026-06-16
**Keyboard bulk scoring: whole row/column apply + copy-down (backlog #17)**
- Scoring grids (Assets, Threats, Vulnerability, Controls, Residual Risk, Impact) now support bulk keyboard entry on top of the existing 1-5/arrow-key scoring: Shift+1-5 sets every score cell in the current row (e.g. all criteria for one asset) to that value in one keypress; Alt+1-5 sets the same column position across every row of the table (e.g. one criterion for every threat); Ctrl/Cmd+D copies the focused cell's value into the cell directly below and moves focus there for rapid fill-down
- Useful for large grids where many threats/assets share the same score for a given criterion — previously every cell had to be set individually
- The "⌨" keyboard-shortcut hint shown above each scoring grid now lists the new shortcuts

## v2.049 — 2026-06-16
**Dashboard risk-profile cards now click through to a filtered Risk Register (backlog #4)**
- The five risk-count cards in the Dashboard's "Pre-Mitigation Risk Profile" matrix (Very High/High/Medium/Low/Very Low) are now buttons — clicking one jumps to the Risk Register tab pre-filtered to that severity
- Risk Register shows a banner while a filter is active, naming the severity and with a "✕" to clear it back to the full list
- R# row numbers stay consistent with the unfiltered list (and with the dashboard matrix's own R# labels) while filtered, instead of renumbering from 1

## v2.048 — 2026-06-14
**QA / completeness gate before export (backlog #9)**
- Word and Excel export now run a completeness check first: empty project/client name, no assets, no threats, threats missing a Threat Assessment/Vulnerability/Impact score, and High/Very High risks with no residual score or ALARP justification
- If anything is flagged, a confirm dialog lists the issues and lets the assessor export anyway or go back and fix them first — nothing is blocked outright, this only surfaces gaps that were previously silent

## v2.047 — 2026-06-14
**Accessibility: focus trap on all modals + screen-reader labels (backlog #16)**
- All four modal dialogs (Confirm, Setup Wizard, Assessments manager, Load from Back-ups) now trap Tab/Shift+Tab focus inside the dialog while open and restore focus to the trigger element on close, instead of letting keyboard focus escape to the page behind them
- The Setup Wizard now has a proper `role="dialog"`/`aria-modal` and closes on Escape (previously it had neither)
- Toast notifications now use `role="status" aria-live="polite"` so screen readers announce them
- Score buttons (1-5 scoring grids used throughout Vulnerability/Threats/Risk Register) are now `role="radio"`/`role="radiogroup"` with `aria-label`/`aria-checked` describing the value and its meaning, not just a hover tooltip

## v2.046 — 2026-06-12
**Fix: mobile pinch-zoom getting stuck after tapping a form field**
- On Android/iOS, all form inputs, dropdowns and textareas rendered below the 16px threshold (12.5px, per the Sentinel type scale). Tapping into any field on a phone made the browser auto-zoom in to the caret, and the page stayed zoomed in afterwards with no easy way to zoom back out
- On screens ≤768px wide, all `input`/`select`/`textarea` elements now render at 16px, which stops the browser from auto-zooming on focus. Desktop sizing (12.5px) is unchanged

## v2.045 — 2026-06-12
**UI consistency pass: Sentinel design tokens applied app-wide**
- The 15 tabs still on the pre-redesign visual style (Crime, Assets, Threats, POI, Vulnerability, Impact, Controls, Risk Register, Residual Risk, Summary, Dashboard, SBD, Methodology, Database, Settings) now share the same colours, type scale, radii and focus styles as the Context tab, via a remap of the shared legacy CSS onto the Sentinel design tokens (`--ink-*`, `--s-*`, `--accent`, `--ok`/`--warn`/`--info`, `--vh-bg`) — no JSX/logic changes
- Fixed a contrast bug: sticky threat-table column headers had white text on a near-white background (invisible); now dark text on the Sentinel surface colour
- Toast notifications, focus rings, "locked"/destructive button states and the terrorism/crime threat-chip colours now use the same semantic tokens as the rest of the app instead of one-off hex values
- Removed ~70 lines of dead pre-redesign CSS (`.header`, `.nav`, `.content`, `.grid-5`, `.grid-7`, unused `.app` rules) that were never referenced after the Sentinel sidebar replaced the old tab bar
- Replaced four hardcoded `#d4d4d4` empty-state colours with the shared muted token

## v2.044 — 2026-06-10
**Word deliverable: escaping + page headers/footers**
- All exports (Word, Excel, Print/HTML) now HTML-escape user-entered text. Previously a client called "R&D Holdings", a note containing "<2m" or quotes in any field corrupted or garbled the exported document
- Word export gains a running page header (project name + project number) and footer with real Word page numbers (Page X of Y), client, generation date and tool version
- Client data history purge: projects/ removed from ALL git history (git-filter-repo) and force-pushed

---

## v2.043 — 2026-06-10
**Multi-assessment manager**
- The browser can now hold multiple assessments side by side. New "Assessments" button in the toolbar (and the Workspace breadcrumb) opens a manager listing every assessment stored in this browser with name, client and last-updated time
- Open, create and delete assessments from the manager; the current assessment is saved automatically before switching
- "Duplicate" now creates a genuine separate copy you can switch between — previously it renamed the working copy in place
- Existing single-assessment data is migrated automatically on first load; deleting the active assessment falls back to the next one (or a fresh blank)
- Client assessment data (projects/) is no longer tracked in the code repository

---

## v2.040 — 2026-06-09
**UX polish pass (screenshot-audited)**
- Fixed Residual Risk & Treatments table: "Controls" header overflowed its 60px column and overlapped "Post Likelihood"; columns rebalanced and Pre-L/Pre-I/Pre-Rating no longer wrap mid-word
- Buttons no longer wrap their labels onto two lines (e.g. "Copy to Word" on the Vulnerability tab)
- Points of Interest empty state now contains the "+ Add Point of Interest" action and explains what a POI is
- Standardised "Copy for Word" → "Copy to Word" across all tabs

---

## v2.039 — 2026-06-09
**App-wide reliability and accessibility fixes**
- Fixed crime comparison month calculation: in January/February it produced invalid months (`YYYY-00`, `YYYY--1`) or the wrong year, so the 10/50-mile comparison silently returned no data; now uses proper date arithmetic and tries the three most recent months per point
- Duplicate Assessment no longer clears the browser autosave before the duplicated state is re-saved, closing a window where closing the tab immediately after duplicating lost all unsaved work
- Loading an assessment file now validates the JSON is an object and that list fields (assets, threats, meetings, POIs) are arrays, preventing crashes from malformed files; added a file-read error handler
- Confirm dialogs and the back-up browser modal now close on Escape and carry proper dialog ARIA roles; the back-up browser close button has an accessible label
- Added visible keyboard focus outlines to buttons that previously had none (toolbar, sidebar, presets, lock, threat chips, treatment toggles, add/remove buttons)
- Added meta description and theme-color tags

---

## v2.038 — 2026-06-07
**Remove dead emoji icon data from SBD requirements**
- Removed unused `icon` fields from `SBD_DATA` category definitions — these emoji were never rendered in the UI but remained as leftover data from before icons were dropped from the SBD section (per outstanding `todo` item: icons don't look good, especially in Word exports)
- Cleared the resolved `todo` file — the remaining items (POI Word export filtering, Arial 9pt export styling, AVL/Impact A4-friendly chunked exports, SBD "N/A" status excluded from export) were already implemented in prior releases

---

## v2.008 — 2026-04-21
**Setup wizard: site profile moved to step 2**
- Site profile questions now appear immediately after development type selection, before assets and threats are reviewed
- Effects (threat deselection, treatment scope) are applied at step 2→3 transition, so assets and threats lists are already tailored when the user reaches the review steps
- Back navigation from the assets step correctly restores the unfiltered threat list so site profile answers can be revised

## v2.007 — 2026-04-21
**Treatment scope wired into assessment throughout**
- Treatment category scope (set during wizard setup) now filters treatment suggestions in the crime/threats tab and risk register (assets and POIs)
- Categories turned off (e.g. no CCTV, no access control) are suppressed from suggested measures across the whole assessment
- Scope persists to localStorage and resets correctly when starting a new assessment
- Treatment category toggles added to the Context tab so scope can be adjusted at any point without re-running the wizard

## v2.006 — 2026-04-21
**Wizard UI polish**
- Removed emoji icons from development type selection cards in setup wizard

## v2.005 — 2026-04-21
**All development types populated in setup wizard**
- Added descriptions for all 9 development types in wizard step 1 (Schools/University, Datacentre, Government and Masterplan were previously missing)

## v2.004 — 2026-04-17
**Setup wizard: 12-question site profile added**
- Added site profile questionnaire as step 4 of the setup wizard
- Answers automatically deselect irrelevant threats (e.g. no HVM → VBIED/VAAW removed; no vehicle access → vehicle-borne threats removed; no at-risk individuals → KRE removed)
- Answers adjust treatment category scope (no CCTV → external electronic off; no access control → internal electronic off)
- Unanswered questions do not block progression

## v2.003 — 2026-04-17
**Setup wizard introduced**
- New 4-step wizard launches automatically for fresh assessments
- Step 1: select development type to auto-load asset and threat presets
- Step 2: review and customise asset list (include/exclude, reorder, edit descriptions)
- Step 3: review and customise threat list by category (Terrorism / Crime)
- Step 4: confirm configuration and launch assessment
- Wizard re-launches on "Start New Assessment"

## v2.002 — 2026-04-17
**Bug fix: localStorage empty-state override**
- Fixed issue where a fresh localStorage state was overriding API defaults on load, leaving assets and threats empty

## v2.001 — 2026-04-17
**Bug fix: API authentication**
- Fixed `/api/db` auth to accept session cookie as fallback when build-time API key is unavailable
- Session cookie set correctly on Basic Auth login

## v2.000 — 2026-04-17
**Data protection & build pipeline**
- All asset, threat and treatment data constants moved to server-side `/api/db` endpoint (no longer exposed in client HTML)
- Edge Middleware added for HTTP Basic Auth access control
- Build step added to obfuscate application JavaScript before Vercel deployment

---

## v1.997 — prior
**Database overhaul**
- Assets, threats and treatments made fully editable at runtime via in-app database editor
- `assetPresetsDB` state introduced for customisable presets per session

## v1.996 and earlier
- Word export and layout improvements for security consultant workflow
- Crime map data point cap increased and search radius reduced to 0.5 miles
- Various bug fixes and UI improvements
