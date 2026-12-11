# Experience Badges Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Work experience opens as ID badges that lift off a wall rail, replacing the poster and its side panel.

**Architecture:** The phone's lift becomes a shared `useHeldFlight` hook. Blender builds the rail (baked) and one badge template (unlit, left out of the bake); the scene clones the template per job and stretches live HTML over it with the existing `ScreenHtml`.

**Tech Stack:** Next.js 16.3, React 19.2, R3F 9, drei 10, Tailwind 4, `node --test`, Blender 4.5.

**Spec:** `docs/superpowers/specs/2026-12-11-experience-badges-design.md`

## Global Constraints

- No new dependencies, no Sanity changes, no company logos; UI copy in English; existing tokens; no `any`; CMS data nullable.
- Flights 1.1 s ease-in-out with the camera; held badge fills 80% of the limiting axis; text 1:1.
- `prefers-reduced-motion`: jump, no fades. `room.glb` ≤3 MB.
- Standard View, mobile, monitor and phone behave as before.
- Owner's dev server: http://localhost:7000. Ports 3000/3100 belong to other projects.

## Review Focus

- Switching badges mid-flight, or badge ↔ phone/monitor directly: nothing is left dead or hanging in the air (Task 3).
- Double-click on a badge or on `›`: never leaves to the room (Task 3).
- Odd CMS data: no jobs, one job, six jobs, missing company/position/dates/description, a very long description (Tasks 1, 4).
- Arrow keys while scrolling a long badge: left/right switch, up/down scroll (Task 4).
- The phone still lifts, lowers and buzzes exactly as before (Task 2).

## File Structure

| File (`frontend/` unless noted) | Responsibility |
|---|---|
| `lib/badges.ts` (new) | Job order, dates, hanging positions, strip colours |
| `lib/held.ts` (new) | Held size and held position, shared with the phone |
| `lib/room.ts` | Rail and badge boxes, camera; poster becomes decor |
| `components/scene/DesktopScene.tsx` | `useHeldFlight`, badges |
| `components/scene/useRoomModel.ts` | Exposes the badge template |
| `components/badge/BadgeScreen.tsx` (new) | What a badge shows |
| `components/HomeClient.tsx` | Which badge is open |
| `blender/shapes.py`, `build_room.py`, `scripts/export-room.ts` | Upright rounded plate; badge group |

---

### Task 1: Badge data

**Files:** Create `lib/badges.ts`, `lib/held.ts`, `lib/badges.test.ts`; Modify `lib/phone.ts` (re-use), `lib/phone.test.ts`

**Interfaces — Produces:**
- `held.ts`: `heldSize(vw, vh, aspect): Size & { fill: number }`; `heldPosition(pose, d): Vec3` (moved `heldPhonePosition`). `phoneSize(vw, vh)` becomes `heldSize(vw, vh, PHONE_ASPECT)`
- `badges.ts`: `BADGE_ASPECT = 0.22 / 0.34`; `sortJobs(jobs?: Experience[] | null): Experience[]`; `jobYears(job): string`; `badgeOffset(i, n): number` (metres along the rail, centred on 0, newest first); `BADGE_STRIPS: string[]`

- [ ] **Step 1: Failing tests**

```ts
const job = (startDate?: string, endDate?: string) => ({ position: "p", company: "c", startDate, endDate, description: [] }) as Experience;

test("sortJobs puts current jobs first, then the latest start", () => {
  const a = job("2018-01", "2019-01"), b = job("2021-01"), c = job("2020-01", "2021-01"), d = job(undefined, "2015-01");
  assert.deepEqual(sortJobs([d, a, b, c]), [b, c, a, d]);
  assert.deepEqual(sortJobs(null), []);
});
test("jobYears", () => {
  assert.equal(jobYears(job("2021-03")), "2021 – Present");
  assert.equal(jobYears(job("2018-01", "2019-06")), "2018 – 2019");
  assert.equal(jobYears(job("2018-01", "2018-06")), "2018");
  assert.equal(jobYears(job(undefined, "2019-06")), "2019");
  assert.equal(jobYears(job()), "");
});
test("badges hang centred, evenly, inside the rail", () => {
  assert.deepEqual([badgeOffset(0, 1)], [0]);
  assert.deepEqual([badgeOffset(0, 2), badgeOffset(1, 2)], [-0.15, 0.15]);
  for (const n of [1, 2, 3, 6]) for (let i = 0; i < n; i++) assert.ok(Math.abs(badgeOffset(i, n)) <= 0.36);
});
test("heldSize centres on whole pixels for any aspect", () => {
  for (const [vw, vh] of [[800, 700], [1366, 768], [1440, 900]]) {
    const { width, height } = heldSize(vw, vh, BADGE_ASPECT);
    assert.ok(Number.isInteger((vw - width) / 2) && Number.isInteger((vh - height) / 2));
  }
});
```

- [ ] **Step 2:** `pnpm test` → FAIL, missing modules. Implement. → PASS, existing phone tests included.
- [ ] **Step 3:** Commit `feat(badges): job order, dates and layout`.

---

### Task 2: Shared lift

**Files:** Modify `components/scene/DesktopScene.tsx`

**Interfaces — Produces:** `useHeldFlight({ outer, rest, heldAt, held, arc, reducedMotion, onArrive }): { flying: RefObject<boolean> }` where `rest`/`heldAt` are `{ position: Vector3; quaternion: Quaternion }`; `heldTransform(pose, size, height, normal: "y" | "x", lift, vw, vh)`. `onArrive` fires once per landing with the `held` value.

- [ ] **Step 1:** Extract both from `PhoneRig`/`heldPhone`; `PhoneRig` uses them and keeps only the buzz and its HTML. No behaviour change.
- [ ] **Step 2:** `pnpm test && pnpm lint && pnpm exec tsc --noEmit` → pass. In Chrome: phone lifts; Esc mid-lift; reopen mid-drop; resize while held; reduced motion; region rect at 1440×900 is `534,90,372,720`.
- [ ] **Step 3:** Commit `refactor(scene): share the phone's lift`.

---

### Task 3: Rail, badges and their flight

**Files:** Modify `lib/room.ts`, `lib/room-glb.test.ts`, `scripts/export-room.ts`, `blender/shapes.py`, `blender/build_room.py`, `components/scene/useRoomModel.ts`, `DesktopScene.tsx`, `HomeClient.tsx`, `components/view/RoomIcons.tsx`, `RoomPanel.tsx`; Regenerate `room.json`, `room.glb`

**Interfaces:**
- Consumes: Task 1 and 2
- Produces: `room.ts` `BADGE: Box[]` (template, first box is the card), `BADGE_FACE: Box`; glb root node `badge`, pivot on the card's centre; `RoomModel.badge: Object3D`; `DesktopScene` props `badges: { count: number; open: number; screens: ReactNode[] | null; onPick(i: number): void }`

- [ ] **Step 1: Baseline shots** (1440×900, reduced motion): overview, about, showcase, stack, contact.
- [ ] **Step 2: Failing test** in `room-glb.test.ts`: roots are `[...ROOM_ORDER, "badge", "decor"]`; `badge` translation equals `BADGE[0].position`. Run → FAIL.
- [ ] **Step 3: Model.** Poster boxes move to `DECOR`. `OBJECTS.experience`: wood rail, sketch `(0, 3.12, 2.74, 0.03, 0.76, 0.07)`, hooks are part of the template. Template at sketch y 3.5: card plate `0.012 × 0.22 × 0.34` (new part `"plate"`: `slab` standing up, facing +x, corner radius 0.018), face inset in `#2c2540`, strip across the top 22% named `badge_strip`, clip, two lanyard straps up to a hook. All glow; hidden during the bake like the phone; baked rail only. `experience.camera` looks at the rail centre from `+x`, slightly `+z`.
- [ ] **Step 4: Rebuild** (`node scripts/export-room.ts`, then Blender). `pnpm test` → pass.
- [ ] **Step 5: Scene.** One clone per job at `badgeOffset`, own materials, strip tinted `BADGE_STRIPS[i % n]`. Each uses `useHeldFlight` with `held = focus === "experience" && open === i` and renders `screens[i]` in `ScreenHtml`. Clicking a clone calls `onPick(i)` and lets the click bubble to the room object. `phoneHeld` generalises to "the held object for this focus has landed", reset when focus or `open` changes.
- [ ] **Step 6: HomeClient.** `badge` index state: 0 whenever focus leaves and comes back through the HUD. `destination` includes it. Screens stay mounted until arrival elsewhere. The background-click guard and `paused` include the badge; no `RoomPanel` for experience (remove its case); `panelOpen` is false for it. Icon becomes an ID card.
- [ ] **Step 7: ROOM GATE.** Compare with Step 1: only the rail area may differ. **If anything else visibly changed, STOP and show the owner.** If the rail is hard to make out in the overview, add one small warm wall lamp there and say so.
- [ ] **Step 8:** In Chrome with placeholder HTML: each Review Focus flight. Commit `feat(badges): ID badges lift off a wall rail`.

---

### Task 4: What a badge shows

**Files:** Create `components/badge/BadgeScreen.tsx`; Modify `HomeClient.tsx`

**Interfaces — Produces:** `BadgeScreen({ job, index, count, strip, name, photo, ready, visible, onGo(i: number) })`

- [ ] **Step 1: Build** to the spec's sketch: strip with the company; photo or `initials(name)`, name; position; `jobYears`; `RichText` description in a focusable scroll area; footer `‹ i / n ›` when `count > 1`, disabled at the ends. `role="region"`, label `Experience: <company>`; `inert={!ready}`; the phone's opacity classes. Missing fields leave no gap or stray dash. Arrow keys only while `ready`. Focus lands on the scroll area with `preventScroll`.
- [ ] **Step 2:** `pnpm test && pnpm lint && pnpm exec tsc --noEmit` → pass. In Chrome: rect matches the card ≤2 px at 1440×900, 1366×768, 800×700; DPR 1 and 2 as sharp as a plain clone; Review Focus data cases by temporarily editing props (reverted); keyboard-only run; `--reduced-motion`.
- [ ] **Step 3:** Commit `feat(badges): badge face`.

---

### Task 5: Docs and final check

- [ ] **Step 1:** `PRD.md` 6.1, 6.2 and §7 table, `DESIGN.md` panel and z-index notes: experience opens on badges.
- [ ] **Step 2:** `pnpm test && pnpm lint && pnpm build` → pass. Against `next start -p 3210`: keyboard run; mobile has no canvas, `glbRequests=0`; phone and monitor still work.
- [ ] **Step 3:** Commit `docs: experience opens on badges`. Ask the owner to judge smoothness on a real GPU.
