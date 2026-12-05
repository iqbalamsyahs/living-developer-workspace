# Monitor Desktop OS Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Clicking the monitor zooms the camera head-on to the screen, which "boots" into a mini desktop OS: a "Proyek" app (category sidebar + thumbnail grid) where each project opens in its own draggable, stackable, maximizable window.

**Architecture:** The desktop is a DOM overlay (crisp text, accessible), not drawn in WebGL. The camera flies to a head-on pose computed from the viewport aspect, so the 3D screen always lands in a centered rect that a pure function (`screenRect`) can compute without projecting; the overlay is placed on that rect once the camera reports arrival. Window state is a pure reducer in `lib/desktop.ts`, tested with `node --test`; React components only render it.

**Tech Stack:** Next.js 16 App Router, React 19, React Three Fiber 9 + drei 10, Tailwind 4 tokens in `frontend/app/globals.css`, Sanity schema in `studio-portofolio/`, Node 26 `node --test` with native TS stripping (pure `.ts` only; `.tsx` has no test runner).

**Spec:** `docs/superpowers/specs/2026-11-21-monitor-desktop-os-design.md`

## Global Constraints

- Follow `AGENTS.md`: RSC by default, `'use client'` only where needed; no `any`; Tailwind utilities only (tokens: `background #0F0D17`, `surface #1A1626`, `line #2C2540`, `primary #FFB86B`, `secondary #B39DDB`, `text-primary #F3ECE4`, `text-secondary #A99FB5`); 3D from primitives; 60FPS.
- Before writing Next.js code, read the relevant guide under `frontend/node_modules/next/dist/docs/` (this Next version has breaking changes).
- All CMS fields are nullable: a project with no `category` appears only under **Semua**; no `context` → no label; no `coverImage` → placeholder with the project's initials.
- Categories, in this order, values → labels: `dashboards` → "Dashboards", `web-apps` → "Web Apps", `e-learning` → "E-Learning", `websites` → "Websites". Contexts: `office` → "Kantor", `freelance` → "Freelance", `personal` → "Personal". Sidebar first entry: "Semua".
- No minimize button. Window title bar: close + maximize only.
- Clicking a thumbnail whose project window is already open focuses that window (no second copy).
- Maximize = fill the desktop area (the monitor screen rect), not the browser window. Windows cannot be dragged outside the desktop area.
- Boot animation after camera arrival: under 1 second. `prefers-reduced-motion`: camera jumps (existing `reducedMotion` path) and the desktop appears without the boot animation.
- Keyboard: Tab reaches thumbnails, Enter opens, Esc closes the top window; Esc with no window open exits the monitor; focus returns to the HUD "Projects" nav button (`[data-room="showcase"]`) on exit.
- Mobile and Standard View unchanged. Other room objects keep using `RoomPanel`.
- Content scope: add Cengli and ACFC only; give the 6 existing projects `category`/`context`; do not rename, merge, or delete existing project documents.

## Review Focus

1. Project with no cover, no category, no context, no summary (most existing 6 have no body/role): thumbnail shows initials placeholder, window shows no empty headings. → test in Task 3 (`filterProjects`/`initials`), manual check in Task 6.
2. Browser resized while the desktop is open: overlay re-fits and open windows are re-clamped inside the new area. → reducer `resize` action test in Task 3.
3. Esc layering: Esc closes windows one at a time (top first), and only then exits; Esc inside a focused window does not also close the room. → reducer `closeTop` test in Task 3, manual check in Task 6.
4. Small desktop viewport (768–1024 wide): desktop area grows past the bezel to a readable minimum. → `screenRect` test in Task 3.
5. WebGL context lost or view toggled while the desktop is open: falls back to Standard View with no orphan overlay. → manual check in Task 6 (`HomeClient` already drops `focus` when `showHUD` turns false; the overlay must be keyed on `focus === "showcase"`).

---

### Task 1: Project `category` and `context` in schema and data model

**Files:**
- Modify: `studio-portofolio/schemaTypes/documents/project.ts` (add two fields after `role`)
- Modify: `frontend/lib/sanity/queries.ts:16-19` (add `category, context` to the projects projection)
- Modify: `frontend/lib/portfolio.ts` (types, `RawProject`, `buildPortfolio` projects map)
- Test: `frontend/lib/portfolio.test.ts`

**Interfaces:**
- Produces (in `frontend/lib/portfolio.ts`):
  - `export type ProjectCategory = "dashboards" | "web-apps" | "e-learning" | "websites";`
  - `export type ProjectContext = "office" | "freelance" | "personal";`
  - `export const PROJECT_CATEGORIES: readonly ProjectCategory[]` (order above), `export const PROJECT_CONTEXTS: readonly ProjectContext[]`
  - `ContentItem.category?: ProjectCategory`, `ContentItem.context?: ProjectContext` (project only)

- [x] **Step 1: Write the failing tests** in `frontend/lib/portfolio.test.ts`:

```ts
test("project category and context pass through when valid", () => {
  const p = buildPortfolio({ projects: [{ _id: "p1", category: "web-apps", context: "personal" }] });
  assert.equal(p.projects[0].category, "web-apps");
  assert.equal(p.projects[0].context, "personal");
});

test("unknown or missing category/context become undefined", () => {
  const p = buildPortfolio({ projects: [{ _id: "p1", category: "games", context: "" }, { _id: "p2" }] });
  assert.equal(p.projects[0].category, undefined);
  assert.equal(p.projects[0].context, undefined);
  assert.equal(p.projects[1].category, undefined);
});
```

- [x] **Step 2: Run** `cd frontend && node --test lib/portfolio.test.ts` → FAIL (type/field missing).
- [x] **Step 3: Implement.** `RawProject` gets `category?: string; context?: string`; `buildPortfolio` keeps a value only if it is in `PROJECT_CATEGORIES` / `PROJECT_CONTEXTS`. Schema: two `string` fields named `category` ("Category") and `context` ("Work context") with `options: { list: [{title, value}...], layout: 'radio' }` using the labels/values from Global Constraints. Query: append `category, context`.
- [x] **Step 4: Run** `cd frontend && node --test lib/portfolio.test.ts lib/room.test.ts` → PASS; `cd studio-portofolio && pnpm exec tsc --noEmit` → no errors.
- [x] **Step 5: Commit** `feat(cms): project category and work context`.

---

### Task 2: Content — tag the 6 projects, add Cengli and ACFC

**Files:**
- Create: `content/images/cengli/*.png`, `content/images/acfc/*.png` (copied from git-ignored `.playwright-mcp/`)
- Modify: `content/data.mjs` (projects array), `content/build-import.mjs` (project document mapping)
- Modify: `content/build-import.test.mjs`; regenerate `content/content.ndjson`

**Interfaces:**
- Consumes: field names/values from Task 1.
- Produces: `content/content.ndjson` with 8 `project` documents; owner imports it.

- [x] **Step 1: Copy screenshots.** From `.playwright-mcp/cengli/`: `03b-balances-full.png`, `07b-itemized-receipt-full.png`, `04-settle-up.png`, `02-group-detail.png`, `01-groups.png`, `08-balances-dark.png`. From `.playwright-mcp/acfc/`: `01-home-hero.png`, `02-services.png`, `03-sub-company.png`, `04-mobile.png`. Make the Cengli cover: `03b-balances-full.png` centered on a 1600×900 canvas filled `#0F0D17`, saved as `content/images/cengli/cover.png` (one-off `node -e` with `sharp` from `frontend/node_modules`; height fit, no upscale beyond 900). These are already sanitized per the drafts.
- [x] **Step 2: Update tests** in `content/build-import.test.mjs`:
  - project count `8`;
  - every project has `category` in `["dashboards","web-apps","e-learning","websites"]` and `context` in `["office","freelance","personal"]`;
  - image regex becomes `/^image@(https|file):\/\//`;
  - link whitelist adds `https://github.com/iqbalamsyahs/cengli` and `https://acfcapitals.com/`;
  - `project-cengli` and `project-acfc` have non-empty `body`, `role`, `techStack`, `highlights`, and `gallery.length >= 3`.
- [x] **Step 3: Run** `node --test content/build-import.test.mjs` → FAIL.
- [x] **Step 4: Implement.**
  - `data.mjs`: add `category`/`context` to the 6 existing entries: `cmms` dashboards/office, `new-virtual-cubicle` dashboards/office, `vyneapple-landing`/`vyneapple-app`/`vyneapple-cms` e-learning/office, `mindtrex-academy` e-learning/office.
  - Add `cengli` (web-apps/personal) and `acfc` (websites/freelance) with title, slug, date, role, summary, techStack, highlights, outcomes (omit if the draft section is empty), body paragraphs, links, all copied verbatim from `docs/projects/cengli.md` and `docs/projects/acfc.md`. Respect the drafts' unchecked "Before publish" items (no "atomic", no claimed users). Link labels: "GitHub", "Visit site".
  - `build-import.mjs`: emit the optional fields only when present; `body` via the existing `block()`; `gallery` as `image()` items with `_key`; local images use `image@file:///${absolute path}` resolved with `fileURLToPath(new URL("./images/...", import.meta.url))`.
- [x] **Step 5: Run** `node content/build-import.mjs && node --test content/build-import.test.mjs` → PASS.
- [x] **Step 6: Commit** `feat(content): tag projects; add Cengli and ACFC` (include `content/images/`).
- [ ] **Step 7: Owner imports** (not the agent): in `studio-portofolio/`, `pnpm sanity schema deploy` if used, then `pnpm sanity dataset import ../content/content.ndjson <dataset> --replace`. Tell the owner the exact command; do not run it.

---

### Task 3: Pure desktop logic — categories, layout rect, window reducer

**Files:**
- Create: `frontend/lib/desktop.ts`
- Test: `frontend/lib/desktop.test.ts`

**Interfaces:**
- Consumes: `ContentItem`, `ProjectCategory`, `ProjectContext`, `PROJECT_CATEGORIES` from Task 1.
- Produces:
  - `CATEGORY_LABELS: Record<ProjectCategory, string>`, `CONTEXT_LABELS: Record<ProjectContext, string>`, `ALL_LABEL = "Semua"`
  - `type CategoryFilter = ProjectCategory | "all"`
  - `filterProjects(projects: ContentItem[], filter: CategoryFilter): ContentItem[]` (CMS order kept)
  - `countByCategory(projects: ContentItem[]): Record<CategoryFilter, number>`
  - `initials(title: string): string` (first letters of the first two words, uppercase; "" → "?")
  - `interface Rect { left: number; top: number; width: number; height: number }`
  - `SCREEN_ASPECT = 1.16 / 0.62`, `MONITOR_FILL = 0.86`, `MIN_DESKTOP = { width: 880, height: 520 }`, `VIEWPORT_MARGIN = 16`
  - `screenRect(vw: number, vh: number): Rect` — centered rect of aspect `SCREEN_ASPECT` filling `MONITOR_FILL` of the limiting viewport dimension; if smaller than `MIN_DESKTOP` on either axis, grow that axis to `min(MIN, viewport − 2·VIEWPORT_MARGIN)` (aspect no longer kept), still centered.
  - `interface DesktopWindow { id: string; x: number; y: number; z: number; maximized: boolean }` (x/y relative to desktop area, px)
  - `interface WindowsState { windows: DesktopWindow[]; nextZ: number; area: { width: number; height: number } }`
  - `WINDOW_SIZE = { width: 560, height: 420 }`, `CASCADE = 28`
  - `type WindowAction = { type: "open"; id: string } | { type: "focus"; id: string } | { type: "close"; id: string } | { type: "closeTop" } | { type: "toggleMax"; id: string } | { type: "move"; id: string; x: number; y: number } | { type: "resize"; width: number; height: number }`
  - `windowsReducer(s: WindowsState, a: WindowAction): WindowsState`, `initialWindows(area): WindowsState`, `topWindow(s): DesktopWindow | undefined`
  - Window width/height on render = `min(WINDOW_SIZE, area)`; positions clamp so the window stays fully inside `area`.

- [x] **Step 1: Write failing tests** in `frontend/lib/desktop.test.ts` (projects built with `buildPortfolio`):
  - `filterProjects(..., "all")` returns all; `"web-apps"` returns only those; an uncategorized project appears only in `"all"`.
  - `countByCategory` on `[web-apps, web-apps, undefined]` → `{ all: 3, "web-apps": 2, dashboards: 0, "e-learning": 0, websites: 0 }`.
  - `initials("Cengli — Group Expense")` → `"CG"`; `initials("ACFC")` → `"A"`; `initials("")` → `"?"`.
  - `screenRect(1920, 1080)`: height `1080*0.86 = 928.8`, width `928.8*SCREEN_ASPECT`, but width `> 1920*0.86`, so width-limited: `width = 1651.2`, `height = 1651.2/SCREEN_ASPECT`, centered (`left = (1920-1651.2)/2`).
  - `screenRect(800, 700)`: width-limited `688` → height `≈367.6 < 520` → `height = 520`, `width = 880 > 800-32` → `width = 768`; `left = 16`, `top = 90`.
  - Reducer: `open` a then b → b has higher `z`, b offset by `CASCADE` from a; `open` a again → no new window, a becomes top; `closeTop` removes the highest-z window; `closeTop` on empty → same state; `move` to `(-50, 9999)` clamps to `x = 0`, `y = area.height − min(420, area.height)`; `toggleMax` flips `maximized` and makes it top; `resize` to a smaller area re-clamps every window.
- [x] **Step 2: Run** `cd frontend && node --test lib/desktop.test.ts` → FAIL.
- [x] **Step 3: Implement** `frontend/lib/desktop.ts` (no React, no three imports). Cascade wraps back to `(CASCADE, CASCADE)` when the next position would not fit.
- [x] **Step 4: Run** `node --test lib/desktop.test.ts` → PASS.
- [x] **Step 5: Commit** `feat(desktop): window reducer and screen layout math`.

---

### Task 4: Head-on camera pose for the monitor and arrival callback

**Files:**
- Modify: `frontend/lib/room.ts` (export the screen box, add pose function)
- Modify: `frontend/components/scene/DesktopScene.tsx` (`CameraRig`, props)
- Test: `frontend/lib/room.test.ts`

**Interfaces:**
- Consumes: `MONITOR_FILL` from Task 3 (import from `./desktop.ts`).
- Produces:
  - `export const MONITOR_SCREEN: Box` (the existing `monitorScreen`)
  - `export const CAMERA_FOV = 35` (replace the literal in `DesktopScene` Canvas)
  - `screenFacingPose(screen: Box, fovDeg: number, aspect: number, fill: number): CameraPose` — camera on the screen's front normal (+z in three space), `target` = screen center, distance `d = max(h/2 / (tan(fov/2)·fill), w/2 / (tan(fov/2)·aspect·fill))` where `w,h` = screen `size[0]`, `size[1]`; position `[cx, cy, cz + size[2]/2 + d]`.
  - `DesktopSceneProps.onArrive?: (focus: RoomId | null) => void` — called once when a flight ends (also immediately in reduced motion).

- [x] **Step 1: Write failing test** in `room.test.ts`: for `screenFacingPose(MONITOR_SCREEN, 35, 16/9, 0.86)`, `target` equals `MONITOR_SCREEN.position`, `position[0..1]` equal target x/y, and the z distance (minus `size[2]/2`) equals the width term `0.58 / (tan(17.5°)·(16/9)·0.86)`, since 16/9 < `SCREEN_ASPECT` makes width the limit; for aspect `2.4` it equals the height term `0.31 / (tan(17.5°)·0.86)`.
- [x] **Step 2: Run** `node --test lib/room.test.ts` → FAIL.
- [x] **Step 3: Implement.** In `CameraRig`, when `focus === "showcase"` the pose is `screenFacingPose(MONITOR_SCREEN, CAMERA_FOV, size.width/size.height, MONITOR_FILL)` (read `size` from `useThree`; recompute on resize so the rect stays aligned). Call `onArrive(focus)` where the flight currently sets `anim.current = null`. Monitor hover label/glow stay as they are.
- [x] **Step 4: Run** `node --test lib/room.test.ts` → PASS; `cd frontend && pnpm exec tsc --noEmit` → clean.
- [x] **Step 5: Commit** `feat(scene): head-on monitor pose and arrival callback`.

---

### Task 5: Desktop overlay UI

**Files:**
- Create: `frontend/components/desktop/MonitorDesktop.tsx` (overlay, boot, top bar, `useReducer(windowsReducer)`, Esc handling, resize → `resize` action)
- Create: `frontend/components/desktop/ProjectsApp.tsx` (sidebar + thumbnail grid)
- Create: `frontend/components/desktop/ProjectWindow.tsx` (title bar drag via pointer events + `setPointerCapture`, close/maximize, body = `ProjectDetail`)
- Modify: `frontend/app/globals.css` only if a boot keyframe is needed (alongside `modal-in`), honoring `prefers-reduced-motion`

**Interfaces:**
- Consumes: Task 3 exports; `ProjectDetail` (`components/showcase/ProjectDetail.tsx`), `SanityImage`, `TechPill`.
- Produces: `MonitorDesktop({ projects, onExit, reducedMotion }: { projects: ContentItem[]; onExit: () => void; reducedMotion: boolean })`.

- [x] **Step 1: Read** `frontend/node_modules/next/dist/docs/` for client component guidance; read `ProjectDetail.tsx` fully to confirm it renders nothing for missing fields.
- [x] **Step 2: Implement `MonitorDesktop`.** `position: fixed` at `screenRect(innerWidth, innerHeight)`, `z-20` (above HUD/RoomPanel z-10, below Modal top layer), `role="dialog" aria-label="Proyek"`, `bg-background`, `border border-line`. Top bar: brand on the left, a "Kembali ke kamar" button (calls `onExit`) on the right. Boot: opacity + slight scale-in under 1s, skipped when `reducedMotion`. Esc listener: if `topWindow` exists dispatch `closeTop`, else `onExit()`; `stopPropagation` so `HomeClient`'s Esc handler does not also fire (or `HomeClient` skips its handler while the desktop is open — pick one, see Task 6).
- [x] **Step 3: Implement `ProjectsApp`.** Sidebar buttons "Semua" + the four labels, each with `countByCategory` count, `aria-pressed` on the active one. Grid of `<button>` thumbnails: `SanityImage` (16/9) or an initials placeholder (`initials(title)` on `bg-surface` with `text-primary`), title, and the context label pill when present. Click/Enter → `open`.
- [x] **Step 4: Implement `ProjectWindow`.** Absolutely positioned inside the desktop at `x/y`, size `min(WINDOW_SIZE, area)` or the full area when maximized, `zIndex = z`. Pointer-down anywhere → `focus`. Title bar: title (truncate), maximize toggle, close (`aria-label`s "Maximize"/"Restore"/"Tutup"). Body scrolls (`overflow-y-auto`) and renders `ProjectDetail`. On open, move focus to the window's close button.
- [x] **Step 5: Run** `cd frontend && pnpm exec tsc --noEmit && pnpm lint` → clean.
- [x] **Step 6: Commit** `feat(desktop): monitor desktop overlay, projects app, windows`.

---

### Task 6: Wire into the page and remove the old projects panel

**Files:**
- Modify: `frontend/components/HomeClient.tsx`
- Modify: `frontend/components/view/RoomPanel.tsx` (drop the `showcase` case)
- Delete: `frontend/components/modal/ShowcaseModalContent.tsx` (only `RoomPanel` uses it)

**Interfaces:**
- Consumes: `MonitorDesktop` (Task 5), `DesktopScene` `onArrive` (Task 4).

- [x] **Step 1: Implement.** State `arrived: RoomId | null` set from `onArrive`. When `focus === "showcase"`: render no `RoomPanel` and no `IntroCard`; render `MonitorDesktop` only when `arrived === "showcase"` (and `showHUD`). `onExit` = existing `closePanel`. Skip `HomeClient`'s Esc handler while `focus === "showcase"` (the desktop owns Esc). Clicking the 3D background still calls `closePanel` — the overlay covers the screen area only, so clicks outside it reach the canvas.
- [x] **Step 2: Run** `cd frontend && pnpm exec tsc --noEmit && pnpm lint && node --test lib/*.test.ts && pnpm build` → all pass.
- [x] **Step 3: Manual check** with `pnpm dev` at 1920×1080 and 900×700 (use the `run` skill or a browser): monitor click → zoom → boot → app; filter by category; open Cengli and ACFC, drag, stack, maximize; Esc closes windows one by one, then exits and focus lands on the Projects nav button; resize while open; reduced motion (DevTools emulation) has no fly/boot; toggle Standard View while open leaves no overlay; a project with no cover shows initials. Screenshot each to the scratchpad.
- [x] **Step 4: Commit** `feat: monitor opens the desktop OS; remove projects side panel`.
