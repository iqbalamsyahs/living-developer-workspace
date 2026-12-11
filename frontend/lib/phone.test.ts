import { test } from "node:test";
import assert from "node:assert/strict";
import {
  GREETING_FALLBACK,
  greeting,
  isUnlockSwipe,
  MAILTO_MAX,
  mailtoFits,
  mailtoHref,
  PHONE_ASPECT,
  phoneApps,
  phoneSize,
  shouldBuzz,
  socialName,
} from "./phone.ts";
import { HELD_FILL, heldPosition } from "./held.ts";

test("heldPosition sits d along the view direction from the camera", () => {
  assert.deepEqual(heldPosition({ position: [0, 0, 10], target: [0, 0, 0] }, 2), [0, 0, 8]);
  const pose = { position: [4, 3, 5] as [number, number, number], target: [1, 1, 1] as [number, number, number] };
  const p = heldPosition(pose, 1.5);
  assert.ok(Math.abs(Math.hypot(p[0] - 4, p[1] - 3, p[2] - 5) - 1.5) < 1e-9);
});

test("phoneApps lists messages and mail only with an email, then socials with a url", () => {
  assert.deepEqual(phoneApps(undefined), []);
  assert.deepEqual(phoneApps({ email: "", socials: [{ platform: "linkedin", url: "https://l" }] }), [
    { kind: "social", platform: "linkedin", url: "https://l" },
  ]);
  const full = phoneApps({
    email: "a@b.co",
    socials: [
      { platform: "linkedin", url: "https://l" },
      { platform: "instagram", url: "https://i" },
      { platform: "x", url: "" },
    ],
  });
  assert.deepEqual(full.map((a) => a.kind), ["messages", "mail", "social", "social"]);
});

test("phoneApps adds services after mail, and even without contact details", () => {
  const services = [{ name: "Web Dev", description: "d" }];
  assert.deepEqual(phoneApps({ email: "a@b.co", socials: [] }, services).map((a) => a.kind), ["messages", "mail", "services"]);
  assert.deepEqual(phoneApps(undefined, services), [{ kind: "services" }]);
  assert.deepEqual(phoneApps(undefined, []), []);
});

test("greeting trims the blurb and falls back when empty", () => {
  assert.equal(greeting(undefined), GREETING_FALLBACK);
  assert.equal(greeting("  "), GREETING_FALLBACK);
  assert.equal(greeting(" Hi "), "Hi");
});

test("mailtoHref encodes the message so it arrives intact", () => {
  const msg = "Hi & bye?\n#1 🙂";
  const href = mailtoHref("a@b.co", msg);
  const prefix = "mailto:a@b.co?subject=Hello%20from%20your%20portfolio&body=";
  assert.ok(href.startsWith(prefix));
  assert.equal(decodeURIComponent(href.slice(prefix.length)), msg);
});

test("shouldBuzz only in overview, with contact, without reduced motion, before first open", () => {
  const base = { focus: null, contactActive: true, reducedMotion: false, openedOnce: false };
  assert.equal(shouldBuzz(base), true);
  assert.equal(shouldBuzz({ ...base, focus: "about" }), false);
  assert.equal(shouldBuzz({ ...base, contactActive: false }), false);
  assert.equal(shouldBuzz({ ...base, reducedMotion: true }), false);
  assert.equal(shouldBuzz({ ...base, openedOnce: true }), false);
});

test("phoneApps survives a social with no platform from the CMS", () => {
  const apps = phoneApps({ email: "", socials: [{ platform: null as unknown as string, url: "https://a" }] });
  assert.deepEqual(apps, [{ kind: "social", platform: "link", url: "https://a" }]);
});

test("mailtoFits rejects messages whose encoded link passes the mail-client limit", () => {
  assert.equal(mailtoFits("a@b.co", "hello"), true);
  assert.equal(mailtoFits("a@b.co", "🙂".repeat(200)), false);
  const room = MAILTO_MAX - mailtoHref("a@b.co", "").length;
  assert.equal(mailtoFits("a@b.co", "a".repeat(room)), true);
  assert.equal(mailtoFits("a@b.co", "a".repeat(room + 1)), false);
});

test("socialName uses brand spelling, else capitalizes", () => {
  assert.equal(socialName("github"), "GitHub");
  assert.equal(socialName("linkedin"), "LinkedIn");
  assert.equal(socialName("x"), "X");
  assert.equal(socialName("mastodon"), "Mastodon");
  assert.equal(socialName("link"), "Link");
});

for (const [vw, vh] of [[768, 1400], [800, 700], [1366, 625], [1366, 768], [1440, 900], [2560, 1080]]) {
  test(`held screen is pixel-aligned at about 80% at ${vw}x${vh}`, () => {
    const { width, height, fill } = phoneSize(vw, vh);
    const base = Math.min(vh, vw / PHONE_ASPECT);
    assert.ok(Math.abs(fill - HELD_FILL) < 0.003);
    assert.ok(Math.abs(fill * base - height) < 1e-9);
    assert.ok(Number.isInteger((vw - width) / 2) && Number.isInteger((vh - height) / 2));
    assert.ok(Math.abs(width - height * PHONE_ASPECT) <= 1);
  });
}

test("isUnlockSwipe needs a clear upward drag", () => {
  assert.equal(isUnlockSwipe(10, -60), true);
  assert.equal(isUnlockSwipe(0, -59), false);
  assert.equal(isUnlockSwipe(90, -60), false); // sideways
  assert.equal(isUnlockSwipe(0, 120), false);
});
