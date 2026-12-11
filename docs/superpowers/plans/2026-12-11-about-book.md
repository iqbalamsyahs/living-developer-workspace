# About Book Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** About opens as a book that slides off the shelf and opens in front of the camera, replacing the last side panel.

**Architecture:** Blender builds two unlit half-books hinged at the spine, left out of the bake. `BookRig` drives everything (slide, flight, hinges) from one progress number 0..1, so turning back midway cannot jump. Live HTML covers the open spread through the existing `ScreenHtml`.

**Tech Stack:** Next.js 16.3, React 19.2, R3F 9, drei 10, Tailwind 4, `node --test`, Blender 4.5.

**Spec:** `docs/superpowers/specs/2026-12-11-about-book-design.md`

## Global Constraints

- Work on branch `about-book`. Paths below are under `frontend/` unless noted.
- No new dependencies, no Sanity changes; UI copy in English; existing tokens, dark pages; no `any`; CMS data nullable.
- Services stay on the phone; FAQ is the book's second spread. No shelf ornaments.
- Flight 1.1 s ease-in-out with the camera; held book fills 80% of the limiting axis; text 1:1 and ≥14 px; HTML within 2 px of the book.
- `prefers-reduced-motion`: jump, no fades. `room.glb` ≤3 MB. Shelf position and size unchanged.
- Standard View, mobile, monitor, PC, badges and phone behave as before.
- Owner's dev server: http://localhost:7000. Ports 3000/3100 belong to other projects. Only stop servers you started.

## Review Focus

- Esc mid-flight, reopen mid-return, or About ↔ any other object directly: no jump, nothing dead or left in the air (Task 2).
- Double-click on the shelf: opens and stays open (Task 2).
- Arrows and buttons pressed mid-turn, and arrows while the journal modal is open: never a half-turned or wrong page (Task 3).
- Odd CMS data: no FAQ; one FAQ; blank FAQ entries; only a photo; only journal entries; no photo; blank philosophy; a very long bio; Japanese text (Task 3).
- Journal modal open over the book: Esc closes only the modal, then the book still scrolls and closes (Task 3).
- 800×700: both pages stay readable and scrollable, HUD buttons stay reachable (Task 3).

---

### Task 1: The book's path and its model

**Files:** Create `lib/book.ts`, `lib/book.test.ts`. Modify `lib/room.ts`, `lib/room-glb.test.ts`, `scripts/export-room.ts`, `scripts/export-room.test.ts`, `blender/build_room.py` (repo root). Regenerate `blender/room.json`, `public/models/room.glb`.

**Interfaces — Produces:**
- `lib/book.ts`: `BOOK_ASPECT = 0.68 / 0.46`; `bookPath(p: number): { pull: number; fly: number; open: number }`, each 0..1
- `lib/room.ts`: `BOOK_HINGE: Vec3 = [5.54, 1.516, 0.66]`; `BOOK_PAGE = { w: 0.34, h: 0.46 }`; `BOOK: Record<"book_left" | "book_right", Box[]>`
- `room.glb`: root nodes `book_left`, `book_right`, both with their pivot on `BOOK_HINGE`

- [ ] **Step 1: Failing tests** in `lib/book.test.ts`

```ts
test("the book rests closed on the shelf and ends open in the hand", () => {
  assert.deepEqual(bookPath(0), { pull: 0, fly: 0, open: 0 });
  assert.deepEqual(bookPath(1), { pull: 1, fly: 1, open: 1 });
});
test("it is clear of its neighbours before it turns, and turns before it opens", () => {
  for (let p = 0; p <= 1; p += 0.01) {
    const { pull, fly, open } = bookPath(p);
    if (fly > 0) assert.ok(pull > 0.9, `p=${p}`);
    if (open > 0) assert.ok(fly > 0, `p=${p}`);
  }
});
test("it never steps backwards", () => {
  let last = bookPath(0);
  for (let p = 0.01; p <= 1; p += 0.01) {
    const now = bookPath(p);
    for (const k of ["pull", "fly", "open"] as const) assert.ok(now[k] >= last[k]);
    last = now;
  }
});
test("heldSize centres the book on whole pixels", () => {
  for (const [vw, vh] of [[800, 700], [1366, 768], [1440, 900]]) {
    const { width, height } = heldSize(vw, vh, BOOK_ASPECT);
    assert.ok(Number.isInteger((vw - width) / 2) && Number.isInteger((vh - height) / 2));
  }
});
```

- [ ] **Step 2:** `pnpm test` → FAIL, missing module. Implement `bookPath` with a clamped smoothstep: `pull` over p 0..0.3, `fly` over 0.25..1, `open` over 0.45..1. → PASS.
- [ ] **Step 3: Failing tests** for the model: `room-glb.test.ts` roots gain `book_left`, `book_right`, and both translations equal `BOOK_HINGE` (1e-4); `export-room.test.ts` groups gain both names. → FAIL.
- [ ] **Step 4: Model in `room.ts`.** Closed, upright at the empty end of the third shelf, spine to the room. All boxes glow. `book_left` is the +x half (the front cover); `book_right` mirrors it about x = 5.54. Sketch rows `(x, y, z, w, d, h)` of `book_left`:

| Piece | Row | Colour |
|---|---|---|
| page face | 5.54, 0.32, 1.286, 0.001, 0.34, 0.46 | `#1a1626` |
| page block | 5.541, 0.32, 1.286, 0.029, 0.34, 0.46 | `#d8c9b8` |
| cover | 5.57, 0.314, 1.28, 0.01, 0.346, 0.472 | `#ffb86b` |
| spine half | 5.54, 0.66, 1.28, 0.04, 0.01, 0.472 | `#ffb86b` |
| spine bands | 5.54, 0.67, 1.34 and 1.67, 0.04, 0.001, 0.02 | `#b5763a` |

- [ ] **Step 5: Export and Blender.** `roomSpec` groups gain `...BOOK`, anchors gain `bookHinge`. In `build_room.py` add both names to `pivots` and to `lifted`.
- [ ] **Step 6: Baseline shots** before touching the GLB (1440×900, reduced motion): overview, about, showcase, stack, experience, contact.
- [ ] **Step 7: Rebuild.** In `frontend/`: `node scripts/export-room.ts`; at the root: `blender -b -P blender/build_room.py` in the background (~22 min). `pnpm test` → PASS.
- [ ] **Step 8: ROOM GATE.** Compare the overview with Step 6: only the amber book may differ. **If anything else visibly changed, STOP and show the owner.**
- [ ] **Step 9:** Commit `feat(book): the About book on the shelf`, with the spec and this plan.

---

### Task 2: The book's flight

**Files:** Create `components/scene/BookRig.tsx`. Modify `components/scene/useRoomModel.ts`, `components/scene/DesktopScene.tsx`, `components/HomeClient.tsx`.

**Interfaces:**
- Consumes: Task 1; `heldTransform`, `ScreenHtml` (export them from `DesktopScene.tsx`, or move them to `components/scene/held.tsx` if the import would be circular)
- Produces: `RoomModel.book: { left: Object3D; right: Object3D }` (both positions zeroed, like the badge); `DesktopScene` prop `bookScreen: ReactNode`; `heldTransform`'s `normal` accepts `"-z"`

- [ ] **Step 1: `heldTransform` "-z".** Local y = `up`, local z = −`toCam`, local x = `toCam × up`. The open pages face local −z, so `book_left` ends on the viewer's left.
- [ ] **Step 2: `BookRig`.** One group at `BOOK_HINGE` with both halves inside. A ref holds progress `p`; a change of `held` starts a `FlightClock` (`FLIGHT_S`, 0 under reduced motion) from the current `p` to 1 or 0. Every frame, from `bookPath(p)`:
  - base position: `BOOK_HINGE` + (0, 0, 0.42 × pull); then lerp to `heldAt` and slerp from identity by `fly`
  - hinges: `left.rotation.y = -π/2 × open`, `right.rotation.y = +π/2 × open`
  - light: `setTint` from a dim shelf colour (start from the badges' `WALL_LIGHT`, tune by eye) to full by `fly`; × `HOVER` while hovered and not held
  - `invalidate()` while flying and on arrival; `onArrive(held)` once per landing
  - `heldAt` uses `heldSize(vw, vh, BOOK_ASPECT).fill`, a face of 0.68 × 0.46, and follows resizes
  - `ScreenHtml` at `[0, 0, -0.002]`, rotation `[0, π, 0]`, `worldWidth = 0.46 × width / height`, flat while held and landed
- [ ] **Step 3: Wire.** `BookRig` is inside the `about` `RoomObject`, so clicks and hover are the shelf's. In `DesktopScene`, About joins contact and experience in the "camera and object both landed" gate.
- [ ] **Step 4: `HomeClient`.** Add `bookMounted`, `onBook`, `bookOpen` exactly like the badges' (mount on focus, unmount on arrival elsewhere and on leaving the HUD). `inScene` becomes `focus != null`; `paused` includes `bookOpen`. Until Task 3 the screen is a plain `bg-surface` section of the held size.
- [ ] **Step 5:** `pnpm test && pnpm lint && pnpm exec tsc --noEmit` → pass. In Chrome: the book clears its neighbours and the shelf side; rect matches the modelled pages ≤2 px at 1440×900, 1366×768, 800×700; each flight and double-click in Review Focus; resize while held; `--reduced-motion`.
- [ ] **Step 6:** Commit `feat(book): the book opens in front of the camera`.

---

### Task 3: The pages

**Files:** Create `components/book/BookScreen.tsx`. Modify `components/HomeClient.tsx`, `components/view/HUD.tsx`. Delete `components/view/RoomPanel.tsx`, `components/modal/AboutModalContent.tsx`.

**Interfaces — Produces:** `BookScreen({ name, about, journal, faq, ready, visible, onOpenItem }: { name: string; about: ContentItem; journal: ContentItem[]; faq: FaqItem[]; ready: boolean; visible: boolean; onOpenItem: (id: string) => void })`; `lib/book.ts` `splitFaq(faq?: FaqItem[] | null): [FaqItem[], FaqItem[]]`

- [ ] **Step 1: Build `BookScreen`.** `<section aria-label="About" inert={!ready}>` at `heldSize`, two equal columns, `bg-surface`, a soft shadow down the middle fold; the badge screen's opacity classes.
  - Left, centred: square photo or `initials(name)`; name; `philosophy.trim()` in a blockquote, if any.
  - Right, scrollable, `tabIndex={0}`, focused with `preventScroll` when ready: `h2` from `ROOM_LABELS.about`; bio as `RichText`, 16 px; `Journal` list as in `RoomPanel`, if any. `font-jp` when the bio has Japanese, as `AboutModalContent` does.
  - Left column also scrolls if it overflows. Missing parts leave no gap or stray rule.
- [ ] **Step 2: FAQ spread.** Failing test first in `lib/book.test.ts`: `splitFaq` of 8 gives 4 + 4, of 3 gives 2 + 1, of null gives `[[], []]`, and entries that are null or miss a question or answer are dropped. Then: the second spread shows both halves, all answers visible, each column scrolling. Turning: one leaf over the right half, CSS `rotateY` 0 → −180° about the fold in 0.6 s ease-in-out, front = right page of spread 1, back = left page of spread 2, the pages underneath already those of the destination side; back again reversed; a turn mid-turn reverses from where it is. Instant under reduced motion. Buttons `FAQ` and `About` in the outer bottom corners (none without FAQ); ArrowRight/ArrowLeft only while `ready` and no modal is open. Pages not showing are `inert`. Focus moves to the new spread. Opening the book always starts at spread 1.
- [ ] **Step 3: Remove the panel.** Delete both files and HUD's `panelOpen` with everything it switched. Delete `ExperienceTimeline` too if `git grep` shows no other user.
- [ ] **Step 4:** `pnpm test && pnpm lint && pnpm exec tsc --noEmit` → pass. In Chrome: today's profile needs no scrolling at 1440×900; the Review Focus data cases by temporarily editing props (reverted); the journal modal with one temporary entry; 800×700; sharp text at DPR 1 and 2; keyboard only: HUD About → scroll → Esc → focus back on the HUD button.
- [ ] **Step 5:** Commit `feat(book): About on the book's pages; drop the side panel`.

---

### Task 4: Docs and final check

- [ ] **Step 1:** `PRD.md`, `PRODUCT.md`, `DESIGN.md`: About opens the book; no Room Panel any more.
- [ ] **Step 2:** `pnpm test && pnpm lint && pnpm build` → pass. Against `pnpm start -p 3210`: keyboard run through all five objects; a mobile viewport has no canvas and requests no GLB.
- [ ] **Step 3:** Commit `docs: About opens the book`. Ask the owner to judge smoothness on a real GPU.
