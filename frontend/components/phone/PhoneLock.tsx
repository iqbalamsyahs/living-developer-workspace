"use client";

import { useRef } from "react";
import { EnvelopeClosedIcon, LinkedInLogoIcon, LockOpen1Icon } from "@radix-ui/react-icons";
import { greeting, isUnlockSwipe, type PhoneApp, type PhoneAppId } from "@/lib/phone";

/** Night purple to lamp amber, behind the lock and home screens. */
export const WALLPAPER = "bg-[radial-gradient(120%_55%_at_50%_108%,#ffb86b66,transparent_70%),linear-gradient(#0f0d17,#2a1840_65%,#3a2008)]";

const SHORTCUT =
  "flex h-11 w-11 items-center justify-center rounded-full bg-background/50 text-text-primary transition-colors hover:bg-background/80";

interface PhoneLockProps {
  name: string;
  /** "HH:mm" and "Thu, 10 Dec"; null until known. */
  time: string | null;
  date: string | null;
  zone: string;
  /** Availability line; null hides it. */
  status: string | null;
  blurb?: string;
  apps: PhoneApp[];
  locked: boolean;
  onUnlock: () => void;
  onOpen: (app: PhoneAppId) => void;
}

/** The lock screen: slides up off the home screen on Unlock or an upward swipe. */
export function PhoneLock({ name, time, date, zone, status, blurb, apps, locked, onUnlock, onOpen }: PhoneLockProps) {
  const start = useRef<{ x: number; y: number } | null>(null);
  const hasEmail = apps.some((a) => a.kind === "mail");
  const linkedIn = apps.find((a) => a.kind === "social" && a.platform.toLowerCase() === "linkedin");

  return (
    <div
      data-view="lock"
      inert={!locked}
      onPointerDown={(e) => {
        if ((e.target as Element).closest("button, a")) return;
        start.current = { x: e.clientX, y: e.clientY };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerUp={(e) => {
        const from = start.current;
        start.current = null;
        if (from && isUnlockSwipe(e.clientX - from.x, e.clientY - from.y)) onUnlock();
      }}
      onPointerCancel={() => {
        start.current = null;
      }}
      className={`absolute inset-0 flex touch-none select-none flex-col items-center px-5 pt-16 pb-8 transition-[translate] duration-350 ease-in-out motion-reduce:transition-none ${WALLPAPER} ${
        locked ? "" : "-translate-y-full"
      }`}
    >
      <p className="font-display text-6xl leading-none tabular-nums text-text-primary">{time ?? "--:--"}</p>
      <p className="mt-3 text-sm text-text-primary/80">{date ? `${date} · ${zone}` : zone}</p>
      {status && (
        <p className="mt-4 flex max-w-full items-center gap-2 rounded-full bg-text-primary/10 px-3 py-1 text-xs text-text-primary/90">
          <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
          <span className="truncate">{status}</span>
        </p>
      )}
      {hasEmail && (
        <button
          type="button"
          data-autofocus
          data-app-lock="messages"
          onClick={() => onOpen("messages")}
          className="mt-8 w-full rounded-2xl bg-text-primary/10 p-3 text-left transition-colors hover:bg-text-primary/15"
        >
          <span className="block truncate font-display text-sm text-text-primary">New message from {name}</span>
          <span className="mt-0.5 line-clamp-2 text-xs text-text-primary/75">{greeting(blurb)}</span>
        </button>
      )}
      <div className="mt-auto flex w-full items-center justify-between">
        <span className="h-11 w-11">
          {hasEmail && (
            <button type="button" aria-label="Email" data-app-lock="mail" onClick={() => onOpen("mail")} className={SHORTCUT}>
              <EnvelopeClosedIcon aria-hidden="true" className="h-5 w-5" />
            </button>
          )}
        </span>
        <button
          type="button"
          {...(hasEmail ? {} : { "data-autofocus": true })}
          onClick={onUnlock}
          className="flex items-center gap-2 rounded-full px-4 py-2 text-sm text-text-primary transition-colors hover:bg-background/50"
        >
          <LockOpen1Icon aria-hidden="true" />
          Unlock
        </button>
        <span className="h-11 w-11">
          {linkedIn?.kind === "social" && (
            <a href={linkedIn.url} target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" className={SHORTCUT}>
              <LinkedInLogoIcon aria-hidden="true" className="h-5 w-5" />
            </a>
          )}
        </span>
      </div>
    </div>
  );
}
