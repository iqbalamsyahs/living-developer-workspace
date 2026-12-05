import { test } from "node:test";
import assert from "node:assert/strict";
import { SCENE_TIMEOUT_MS, shouldLeaveSplash, SPLASH_MIN_MS } from "./splash.ts";

test("waits for the minimum time", () => assert.equal(shouldLeaveSplash({ minElapsed: false, needsScene: false, sceneReady: true }), false));

test("no scene needed (mobile, no WebGL, Standard View): leaves after the minimum", () =>
  assert.equal(shouldLeaveSplash({ minElapsed: true, needsScene: false, sceneReady: false }), true));

test("scene needed: holds until ready", () => {
  assert.equal(shouldLeaveSplash({ minElapsed: true, needsScene: true, sceneReady: false }), false);
  assert.equal(shouldLeaveSplash({ minElapsed: true, needsScene: true, sceneReady: true }), true);
});

test("timings match the spec", () => {
  assert.equal(SPLASH_MIN_MS, 1100);
  assert.equal(SCENE_TIMEOUT_MS, 8000);
});
