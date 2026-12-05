# Phone Contact Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Clicking the phone lifts it off the desk to face the visitor; its screen turns on as a DOM overlay with a lock screen, a home screen, and Messages (mailto) / Mail (copy) apps. The monitor desktop's copy switches to English.

**Architecture:** Same pattern as the monitor: pure math and data rules in `lib/phone.ts` (tested with `node --test`), a scene-side `PhoneRig` that moves the phone mesh between its desk transform and a "held" transform in front of the camera's final pose, and an overlay (`components/phone/`) placed on a centered rect that matches the held phone's screen. `DesktopScene` reports `onArrive("contact")` only when both the camera and the phone have arrived.

**Tech Stack:** Next.js 16 App Router, React 19, R3F 9 + drei 10, three, Tailwind 4 tokens in `frontend/app/globals.css`, Node `node --test` with native TS stripping (pure `.ts` only).

**Spec:** `docs/superpowers/specs/2026-12-05-phone-contact-design.md`

## Global Constraints

- Follow `AGENTS.md`: `'use client'` only where needed, no `any`, Tailwind utilities + tokens only (`background #0F0D17`, `surface #1A1626`, `line #2C2540`, `primary #FFB86B`, `secondary #B39DDB`, `text-primary #F3ECE4`, `text-secondary #A99FB5`), 3D from primitives, 60 FPS, no 3D on mobile.
- Read the relevant guide under `frontend/node_modules/next/dist/docs/` before touching a Next API.
- No new dependencies, no server email sending, no schema change.
- All UI copy in English. Fixed strings: subject `Hello from your portfolio`; greeting fallback `Hi! Got a project in mind? Let's talk.`; notification title `New message from {profile.name}`; send note `Opening your mail app…`; fallback row `No mail app?` + buttons `Copy message`, `Copy email`; copy confirmation `Copied`; Mail link `Open in mail app`; overlay `aria-label="Phone"`.
- All CMS data nullable. Contact is active when `contact.email` or `contact.socials` is non-empty (`activeRoomIds`, unchanged).
- `prefers-reduced-motion`: phone and camera jump, no vibration, no screen on/off animation.
- Every open starts at the lock screen with fresh state (draft and sent bubbles reset on mount).
- Mobile and Standard View unchanged. `ContactModalContent` stays (Standard View uses it).
- `lib/*.ts` imported by tests: relative value imports need the `.ts` extension.
- All commands run from `frontend/`.

## Review Focus

1. Contact with socials but no email: home shows only social icons, no Messages/Mail, lock screen has no notification. → `phoneApps` test, Task 1.
2. Message text with `&`, `?`, `#`, newlines, emoji: the mailto body arrives intact. → `mailtoHref` test, Task 1.
3. Switching to another object (3D click or nav) while the phone is held: overlay gone at once, phone flies back to the desk while the camera flies on, no orphan overlay. → e2e check, Task 4.
4. Browser resized while the phone is open: overlay re-fits and the held phone re-poses to match. → `phoneRect` + `heldPhonePosition` tests (Task 1), e2e resize check (Task 4).
5. Vibration never runs under reduced motion, after the phone was opened once, or when Contact is inactive. → `shouldBuzz` test (Task 1), e2e check (Task 4).

---

### Task 1: Pure phone logic

**Files:**
- Create: `frontend/lib/phone.ts`
- Test: `frontend/lib/phone.test.ts`
- Modify: `frontend/lib/room.ts` (export `PHONE_SCREEN`, extract `fitDistance`)
- Test: `frontend/lib/room.test.ts` (existing `screenFacingPose` tests must still pass)

**Interfaces:**
- Produces in `lib/room.ts`:
  - `export const PHONE_SCREEN: Box` — the existing contact screen box (`fromSketch(1.265, 1.015, 1.135, 0.15, 0.29, 0.002, "#1f2c4a", GLOW)`), used in `OBJECTS.contact.boxes`.
  - `export const PHONE_BODY: Box` — the existing `phone` box.
  - `export function fitDistance(w: number, h: number, fovDeg: number, aspect: number, fill: number): number` — `max(h/2 / (tan(fov/2)·fill), w/2 / (tan(fov/2)·aspect·fill))`; `screenFacingPose` calls it.
- Produces in `lib/phone.ts`:
  - `PHONE_FILL = 0.8`; `PHONE_ASPECT = 0.15 / 0.29` (screen width / height when held upright).
  - `phoneRect(vw: number, vh: number): Rect` (`Rect` from `./desktop.ts`): `height = vh·PHONE_FILL`, `width = height·PHONE_ASPECT`, centered. No minimum growth (the phone is centered and narrow, so it never sits under the HUD bar or nav column).
  - `heldPhonePosition(pose: CameraPose, d: number): Vec3` — `pose.position + unit(pose.target − pose.position)·d` (`CameraPose`, `Vec3` type-imported from `./room`).
  - `type PhoneApp = { kind: "messages" } | { kind: "mail" } | { kind: "social"; platform: string; url: string }`
  - `phoneApps(contact?: Contact): PhoneApp[]` — messages and mail first when `email` is non-empty, then one social per `socials` item with a non-empty `url`, in CMS order.
  - `type PhoneView = "lock" | "home" | "messages" | "mail"`; `escapeAction(view: PhoneView): "home" | "exit"` (apps → home; lock/home → exit).
  - `GREETING_FALLBACK`, `MAIL_SUBJECT` constants (copy from Global Constraints); `greeting(blurb?: string): string` (trimmed blurb or fallback).
  - `mailtoHref(email: string, message: string): string` = `` `mailto:${email}?subject=${encodeURIComponent(MAIL_SUBJECT)}&body=${encodeURIComponent(message)}` ``.
  - `shouldBuzz(s: { focus: RoomId | null; contactActive: boolean; reducedMotion: boolean; openedOnce: boolean }): boolean` — true only when `focus === null && contactActive && !reducedMotion && !openedOnce`.
  - `BUZZ_EVERY_MS = 25000`, `BUZZ_FOR_MS = 600`.

- [ ] **Step 1: Write failing tests** in `lib/phone.test.ts`:
  - `phoneRect(1440, 900)` → `height 720`, `width 720·PHONE_ASPECT`, `top 90`, `left (1440 − width)/2`.
  - `heldPhonePosition({ position: [0,0,10], target: [0,0,0] }, 2)` → `[0, 0, 8]`; for a diagonal pose the distance from `pose.position` equals `d` (within 1e-9).
  - `phoneApps(undefined)` → `[]`; `phoneApps({ email: "", socials: [{ platform: "linkedin", url: "https://l" }] })` → `[{ kind: "social", platform: "linkedin", url: "https://l" }]`; with email `"a@b.co"` and linkedin + instagram → kinds `["messages","mail","social","social"]`; a social with `url: ""` is dropped.
  - `escapeAction`: `lock`→`exit`, `home`→`exit`, `messages`→`home`, `mail`→`home`.
  - `greeting(undefined)`, `greeting("  ")` → `GREETING_FALLBACK`; `greeting(" Hi ")` → `"Hi"`.
  - `mailtoHref("a@b.co", "Hi & bye?\n#1 🙂")` starts with `mailto:a@b.co?subject=Hello%20from%20your%20portfolio&body=` and `decodeURIComponent` of the body part equals the input.
  - `shouldBuzz`: true for `{ focus: null, contactActive: true, reducedMotion: false, openedOnce: false }`; false when any one of `focus: "about"`, `contactActive: false`, `reducedMotion: true`, `openedOnce: true`.
  - In `room.test.ts`: `fitDistance(0.15, 0.29, 35, 16/9, 0.8)` equals `0.145 / (Math.tan(17.5°)·0.8)`.
- [ ] **Step 2: Run** `node --test lib/phone.test.ts lib/room.test.ts` → FAIL (module/exports missing).
- [ ] **Step 3: Implement** `lib/phone.ts` and the `lib/room.ts` exports above.
- [ ] **Step 4: Run** `node --test lib/*.test.ts` → all pass.
- [ ] **Step 5: Commit** `feat(phone): phone layout math and contact app rules`.

---

### Task 2: Lift the phone in the scene

**Files:**
- Modify: `frontend/components/scene/DesktopScene.tsx`
- Modify: `frontend/lib/room.ts` (tune `OBJECTS.contact.camera` only if the e2e shots need it; rerun `node --test lib/room.test.ts`)

**Interfaces:**
- Consumes: `PHONE_BODY`, `PHONE_SCREEN`, `fitDistance`, `CAMERA_FOV`, `OBJECTS` (`lib/room.ts`); `PHONE_FILL`, `PHONE_ASPECT`, `heldPhonePosition`, `shouldBuzz`, `BUZZ_EVERY_MS`, `BUZZ_FOR_MS` (`lib/phone.ts`).
- Produces: `DesktopSceneProps.onArrive` keeps its signature; for `focus === "contact"` it fires only after the camera **and** the phone have arrived. New prop `contactOpenedOnce?: boolean` (stops vibration).

- [ ] **Step 1: `PhoneRig`.** Render the contact object through a rig instead of plain `Boxes`: an outer group at `PHONE_BODY.position` with an inner group offset by `−PHONE_BODY.position`, so animating the outer group's position/quaternion moves the whole phone. Keep the `RoomObject` click/hover handlers and label behavior. Phone meshes do not cast shadows (add a `castShadow?: boolean` prop to `Boxes`, default unchanged) so no ghost shadow stays on the desk.
- [ ] **Step 2: Held transform.** When `focus === "contact"`, target position (phone body center) = `heldPhonePosition(OBJECTS.contact.camera, d + (PHONE_SCREEN.position[1] − PHONE_BODY.position[1]))` where `d = fitDistance(PHONE_ASPECT·h, h, CAMERA_FOV, aspect, PHONE_FILL)` with `h = 0.29` (screen long side) and `aspect` from `useThree` size, so the screen plane (in front of the body center by that offset) sits at distance `d`. Target orientation: face the camera's final pose (screen normal toward the camera, long side vertical): build it with an `Object3D` at the target position calling `lookAt(pose.position)`, then rotate so the phone's local `+y` (screen normal) maps to the look direction back to the camera. Otherwise the target is the desk transform (identity on the outer group). Damp position and slerp quaternion with the same `DAMP_LAMBDA`/arrival epsilon as `CameraRig`; reduced motion copies at once. Re-target when `aspect` changes.
- [ ] **Step 3: Arrival gate.** In `DesktopScene`, wrap `onArrive`: for `"contact"` call it once both `CameraRig` and `PhoneRig` reported arrival for the current focus; other ids pass through as today. Call `invalidate()` while the phone is moving (the canvas may be on `frameloop="demand"`).
- [ ] **Step 4: Vibration.** While `shouldBuzz({ focus, contactActive: active.includes("contact"), reducedMotion, openedOnce: contactOpenedOnce })`, every `BUZZ_EVERY_MS` jitter the outer group's rotation (small, fast sine on z/x, < 3°) for `BUZZ_FOR_MS` and pass `hovered` to the phone's `Boxes` during the buzz so the screen glows brighter. Return exactly to the desk transform after each buzz.
- [ ] **Step 5: Check.** `pnpm exec tsc --noEmit; pnpm lint; node --test lib/*.test.ts` → clean. Then with `pnpm dev` running (port from its output): `node scripts/e2e/shoot.mjs ../.shots/phone2 --url http://localhost:<port>/ wait:4000 "eval:document.querySelector('[data-room=contact]').click()" wait:3000 held:shot` and view it: phone upright, centered, screen facing the camera, roughly 80% of viewport height, room visible behind. Also a `buzz:shot` after `wait:26000` in overview (screen brighter, phone tilted) and one `--reduced-motion` run.
- [ ] **Step 6: Commit** `feat(scene): phone lifts to the camera and buzzes on the desk`.

---

### Task 3: Phone screen overlay

**Files:**
- Create: `frontend/hooks/useCopy.ts`
- Modify: `frontend/components/modal/ContactModalContent.tsx` (use `useCopy`)
- Create: `frontend/components/phone/PhoneScreen.tsx` (overlay shell, view state, Esc, on/off animation, lock + home views)
- Create: `frontend/components/phone/PhoneApps.tsx` (`MessagesApp`, `MailApp`)
- Create: `frontend/components/phone/PhoneIcons.tsx` (app icons: messages, mail, linkedin, instagram, generic link; inline SVG, `aria-hidden`, palette colors)
- Modify: `frontend/app/globals.css` (`phone-on` / `phone-off` keyframes next to `desktop-boot`/`desktop-leave`, inside `prefers-reduced-motion: no-preference`)

**Interfaces:**
- Consumes: Task 1 exports; `useLocalTime`, `zoneLabel`, `Availability`, `Contact`, `RawImage`, `SanityImage`.
- Produces:
  - `useCopy(): { copied: boolean; copy: (text: string) => Promise<void> }` — `copied` true for 2 s after a successful copy; clipboard failure leaves it false.
  - `PhoneScreen({ name, contact, availability, photo, onExit }: { name: string; contact?: Contact; availability?: Availability; photo?: RawImage; onExit: () => void })`.

- [ ] **Step 1: `useCopy`** and switch `ContactModalContent` to it (same behavior as today).
- [ ] **Step 2: `PhoneScreen` shell.** `position: fixed` at `phoneRect(innerWidth, innerHeight)`, re-fit on `resize`; `z-20`; `role="region" aria-label="Phone" tabIndex={-1}`; rounded phone frame, status bar with the time, home-indicator button (`aria-label="Home"`) → `home`. View state `PhoneView` starting at `lock`. Esc on window: `escapeAction(view)` → set `home` or run exit. Exit plays `phone-off` (≈220 ms) and calls `onExit` on `animationend`; reduced motion calls `onExit` at once (same pattern as `MonitorDesktop`). `phone-on` boot < 1 s. On mount focus the lock screen's primary control; on view change focus the new view's first control.
- [ ] **Step 3: Lock view.** Large time from `useLocalTime(availability?.timezone || "Asia/Jakarta")` (HH:mm) with `zoneLabel`; `availability.statusText` (fallback `Available for work`) only when `availability?.isAvailable`. When `phoneApps` contains messages: a notification button `New message from {name}` + one-line clamp of `greeting(contact?.blurb)` → `messages`. An `Unlock` button → `home`.
- [ ] **Step 4: Home view.** Grid of `phoneApps(contact)`: messages → `messages`, mail → `mail`, social → `<a target="_blank" rel="noopener noreferrer">` with the platform name as label (capitalized) and its icon (generic link icon for unknown platforms).
- [ ] **Step 5: `MessagesApp`.** Header with back (`aria-label="Back"` → `home`), name, optional photo (`SanityImage`). Incoming bubble = `greeting(contact.blurb)`. Textarea (`aria-label="Message"`) + Send (`aria-label="Send"`, disabled while trimmed text is empty). Send: append the text as an outgoing bubble, clear the draft, `window.location.href = mailtoHref(email, text)`, then show `Opening your mail app…` and the `No mail app?` row with `Copy message` (copies the last sent text) and `Copy email`, each showing `Copied` via `useCopy`, plus an `aria-live="polite"` region. Bubbles live in component state (kept while switching views in one open, reset on remount).
- [ ] **Step 6: `MailApp`.** Back button, email as selectable text, `Copy` (→ `Copied`), `Open in mail app` link `mailto:{email}`, `aria-live` region.
- [ ] **Step 7: Run** `pnpm exec tsc --noEmit; pnpm lint` → clean.
- [ ] **Step 8: Commit** `feat(phone): lock screen, home, Messages and Mail overlay`.

---

### Task 4: Wire the phone into the page

**Files:**
- Modify: `frontend/components/HomeClient.tsx`
- Modify: `frontend/components/view/RoomPanel.tsx` (drop the `contact` case and its import)

**Interfaces:**
- Consumes: `PhoneScreen` (Task 3), `DesktopScene` `onArrive` gate and `contactOpenedOnce` (Task 2).

- [ ] **Step 1: Implement.** `onPhone = focus === "contact"`, `phoneOpen = onPhone && arrived === "contact"`. Render no `RoomPanel`/`IntroCard` while `onPhone`; render `PhoneScreen` only when `phoneOpen` (and `showHUD`), `onExit = closePanel`. `HomeClient`'s Esc handler is skipped while `desktopOpen || phoneOpen` (during the flight it still cancels). `paused={desktopOpen || phoneOpen}`. `contactOpenedOnce` state set true the first time `focus` becomes `"contact"`. HUD `panelOpen={focus != null && !onMonitor && !onPhone}`.
- [ ] **Step 2: Run** `pnpm exec tsc --noEmit; pnpm lint; node --test lib/*.test.ts; pnpm build` → all pass.
- [ ] **Step 3: e2e checks** with `pnpm dev` (port from its output), each via `scripts/e2e/shoot.mjs` `eval` + `shot`, viewing the PNGs:
  1. Nav Contact → `wait:3500` → overlay present, focus on the notification; `shot` shows the screen exactly over the held phone.
  2. Notification → Messages; type via `eval` (set textarea value + `input` event), Send → outgoing bubble, `No mail app?` row visible; `Copy email` → `Copied`.
  3. `key:Escape` → home; `key:Escape` → overlay gone after ≈300 ms, focus on `[data-room=contact]`, phone back on the desk in a `shot`.
  4. Open phone, then click nav `[data-room=about]` → no `[aria-label=Phone]` at once, `shot` after 2 s shows the bed framed and the phone on the desk (Review Focus 3).
  5. Open phone, `resize:1100x700`, `wait:800`, `shot` → overlay still over the held phone (Review Focus 4).
  6. `--reduced-motion`: open → overlay without animation; overview `wait:30000` → no buzz. Normal run: buzz visible in overview, none after the phone was opened once (Review Focus 5).
  7. Esc right after clicking Contact (mid-flight) → no overlay, camera back to overview.
  8. With the phone open, force `WEBGL_lose_context` → Standard View + status message, no `[aria-label=Phone]`.
- [ ] **Step 4: Commit** `feat: phone opens the contact screen; drop the contact side panel`.

---

### Task 5: Monitor desktop copy in English

**Files:**
- Modify: `frontend/lib/desktop.ts`, `frontend/lib/desktop.test.ts` (if a label is asserted)
- Modify: `frontend/components/desktop/MonitorDesktop.tsx`, `ProjectsApp.tsx`, `ProjectWindow.tsx`

- [ ] **Step 1: Replace strings.** `"Proyek"` → `"Projects"` (region label and top-bar fallback), `ALL_LABEL "Semua"` → `"All"`, `CONTEXT_LABELS.office "Kantor"` → `"Office"`, `"Kembali ke kamar"` → `"Back to room"`, `"Tutup"` → `"Close"`, `"Kategori proyek"` → `"Project categories"`, `"Belum ada proyek di kategori ini."` → `"No projects in this category yet."`. Update doc comments that quote them.
- [ ] **Step 2: Verify** `git grep -nE "Proyek|Semua|Kantor|Kembali|Tutup|Kategori|Belum ada" -- app components lib` → no output; `node --test lib/*.test.ts; pnpm exec tsc --noEmit; pnpm lint` → clean.
- [ ] **Step 3: Commit** `chore(desktop): English copy to match the rest of the site`.
