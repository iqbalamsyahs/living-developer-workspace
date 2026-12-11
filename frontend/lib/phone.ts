import { heldSize } from "./held.ts";
import type { Contact, Service } from "./portfolio";
import type { RoomId } from "./room";

/** Screen width / height with the phone held upright (PHONE_SCREEN in lib/room.ts is 0.148 × 0.313). */
export const PHONE_ASPECT = 0.148 / 0.313;

export const MAIL_SUBJECT = "Hello from your portfolio";
export const GREETING_FALLBACK = "Hi! Got a project in mind? Let's talk.";

export const BUZZ_EVERY_MS = 25000;
export const BUZZ_FOR_MS = 600;

/** Size (px) of the held phone's screen. */
export const phoneSize = (vw: number, vh: number) => heldSize(vw, vh, PHONE_ASPECT);

export type PhoneApp = { kind: "messages" } | { kind: "mail" } | { kind: "services" } | { kind: "social"; platform: string; url: string };

export function phoneApps(contact?: Contact, services?: Service[] | null): PhoneApp[] {
  const apps: PhoneApp[] = contact?.email ? [{ kind: "messages" }, { kind: "mail" }] : [];
  if (services?.length) apps.push({ kind: "services" });
  for (const s of contact?.socials ?? []) if (s.url) apps.push({ kind: "social", platform: s.platform || "link", url: s.url });
  return apps;
}

/** The apps that open on the phone itself. */
export type PhoneAppId = "messages" | "mail" | "services";

/** Whether a drag across the lock screen (px, down is positive) unlocks it. */
export function isUnlockSwipe(dx: number, dy: number): boolean {
  return dy <= -60 && -dy > Math.abs(dx);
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
