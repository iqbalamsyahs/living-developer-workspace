/** Shortest time the boot splash stays up on desktop (covers hydration and the Standard→HUD flip). */
export const SPLASH_MIN_MS = 1100;
/** How long the splash waits for room.glb before giving up to Standard View. */
export const SCENE_TIMEOUT_MS = 8000;

export interface SplashState {
  minElapsed: boolean;
  /** The 3D room will be shown (desktop, WebGL not ruled out, no Standard View override). */
  needsScene: boolean;
  sceneReady: boolean;
}

export function shouldLeaveSplash({ minElapsed, needsScene, sceneReady }: SplashState): boolean {
  return minElapsed && (!needsScene || sceneReady);
}
