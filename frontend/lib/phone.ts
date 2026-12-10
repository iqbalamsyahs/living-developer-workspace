import { snap, type Rect, type Size } from "./desktop.ts";
import type { Contact } from "./portfolio";
import type { CameraPose, RoomId, Vec3 } from "./room";

/** Share of the viewport height the held phone's screen fills; the scene uses the same value. */
export const PHONE_FILL = 0.8;
/** Screen width / height with the phone held upright (PHONE_SCREEN in lib/room.ts is 0.15 × 0.29). */
export const PHONE_ASPECT = 0.15 / 0.29;

export const MAIL_SUBJECT = "Hello from your portfolio";
export const GREETING_FALLBACK = "Hi! Got a project in mind? Let's talk.";

export const BUZZ_EVERY_MS = 25000;
export const BUZZ_FOR_MS = 600;

/**
 * Where the screen overlay sits: centered, portrait, filling PHONE_FILL of the limiting axis (as fitDistance frames
 * the 3D phone). Narrow enough that it never reaches the HUD bar or nav column.
 */
export function phoneRect(vw: number, vh: number): Rect {
  let height = vh * PHONE_FILL;
  let width = height * PHONE_ASPECT;
  if (width > vw * PHONE_FILL) {
    width = vw * PHONE_FILL;
    height = width / PHONE_ASPECT;
  }
  return { left: (vw - width) / 2, top: (vh - height) / 2, width, height };
}

/**
 * Size (px) of the held phone's screen, snapped to whole pixels so its text stays sharp, and the share of the limiting
 * viewport axis (`fill`) that makes the camera show it at exactly that size.
 */
export function phoneSize(vw: number, vh: number): Size & { fill: number } {
  const base = Math.min(vh, vw / PHONE_ASPECT);
  const height = snap(PHONE_FILL * base, vh);
  return { width: snap(height * PHONE_ASPECT, vw), height, fill: height / base };
}

/** Point `d` in front of the camera along its view direction. */
export function heldPhonePosition(pose: CameraPose, d: number): Vec3 {
  const [px, py, pz] = pose.position;
  const dir = [pose.target[0] - px, pose.target[1] - py, pose.target[2] - pz];
  const len = Math.hypot(dir[0], dir[1], dir[2]);
  return [px + (dir[0] / len) * d, py + (dir[1] / len) * d, pz + (dir[2] / len) * d];
}

export type PhoneApp = { kind: "messages" } | { kind: "mail" } | { kind: "social"; platform: string; url: string };

export function phoneApps(contact?: Contact): PhoneApp[] {
  if (!contact) return [];
  const apps: PhoneApp[] = contact.email ? [{ kind: "messages" }, { kind: "mail" }] : [];
  for (const s of contact.socials ?? []) if (s.url) apps.push({ kind: "social", platform: s.platform || "link", url: s.url });
  return apps;
}

export type PhoneView = "lock" | "home" | "messages" | "mail";

export function escapeAction(view: PhoneView): "home" | "exit" {
  return view === "messages" || view === "mail" ? "home" : "exit";
}

export function greeting(blurb?: string): string {
  return blurb?.trim() || GREETING_FALLBACK;
}

export function mailtoHref(email: string, message: string): string {
  return `mailto:${email}?subject=${encodeURIComponent(MAIL_SUBJECT)}&body=${encodeURIComponent(message)}`;
}

/** Mail clients (Outlook, Windows ShellExecute) cut mailto links at about 2k characters. */
export const MAILTO_MAX = 2000;

export function mailtoFits(email: string, message: string): boolean {
  return mailtoHref(email, message).length <= MAILTO_MAX;
}

const SOCIAL_NAMES: Record<string, string> = { linkedin: "LinkedIn", github: "GitHub", x: "X", instagram: "Instagram", facebook: "Facebook" };

export function socialName(platform: string): string {
  return SOCIAL_NAMES[platform.toLowerCase()] ?? platform.charAt(0).toUpperCase() + platform.slice(1);
}

export function shouldBuzz(s: { focus: RoomId | null; contactActive: boolean; reducedMotion: boolean; openedOnce: boolean }): boolean {
  return s.focus === null && s.contactActive && !s.reducedMotion && !s.openedOnce;
}
