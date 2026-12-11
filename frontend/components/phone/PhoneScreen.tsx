"use client";

import { useEffect, useRef, useState } from "react";
import type { Availability, Contact, RawImage, Service } from "@/lib/portfolio";
import { isUnlockSwipe, phoneApps, phoneSize, type PhoneAppId } from "@/lib/phone";
import { tryFormatLocalDate, zoneLabel } from "@/lib/time";
import { useLocalTime } from "@/hooks/useLocalTime";
import { MailApp, MessagesApp, ServicesApp } from "@/components/phone/PhoneApps";
import { AppCover } from "@/components/phone/PhoneIcons";
import { PhoneHome } from "@/components/phone/PhoneHome";
import { PhoneLock } from "@/components/phone/PhoneLock";
import { GrowLayer } from "@/components/ui/GrowLayer";

interface PhoneScreenProps {
  name: string;
  contact?: Contact;
  services?: Service[];
  availability?: Availability;
  photo?: RawImage;
  /** The phone has been lifted into place: the screen can be used. */
  ready: boolean;
  /** Lit while the phone is held or on its way up; fades out as it is put down. */
  visible: boolean;
  onExit: () => void;
}

/** How long home ignores clicks after unlocking: the lock's slide, and the second click of a double-click on Unlock. */
const UNLOCK_MS = 500;

/** How long an app takes to grow from its icon (s). */
const APP_GROW_S = 0.35;

const measure = () => phoneSize(window.innerWidth, window.innerHeight);

/**
 * What the 3D phone shows, rendered on its glass by DesktopScene and laid out at its held size so text is 1:1.
 * Every open starts at the lock screen. Owns Esc: an app goes back home, home or lock leaves the phone.
 */
export function PhoneScreen({ name, contact, services, availability, photo, ready, visible, onExit }: PhoneScreenProps) {
  const [{ width, height }, setSize] = useState(measure);
  const [locked, setLocked] = useState(true);
  /** Home is usable: the lock has slid away. */
  const [homeReady, setHomeReady] = useState(false);
  const [app, setApp] = useState<PhoneAppId | null>(null);
  /** The open app was opened from the lock screen. */
  const [fromLock, setFromLock] = useState(false);
  // The app on screen: outlives `app` while it shrinks back into its icon.
  const [shown, setShown] = useState(app);
  if (app && shown !== app) setShown(app);
  const [sent, setSent] = useState<string[]>([]);
  const rootRef = useRef<HTMLDivElement>(null);
  const zone = availability?.timezone || "Asia/Jakarta";
  const time = useLocalTime(zone)?.slice(0, 5) ?? null;
  const date = useLocalTime(zone, tryFormatLocalDate);
  const status = availability?.isAvailable ? availability.statusText || "Available for work" : null;
  const apps = phoneApps(contact, services);
  const lastApp = useRef<PhoneAppId | null>(null);

  const open = (id: PhoneAppId) => {
    lastApp.current = id;
    setFromLock(locked);
    setLocked(false);
    setApp(id);
  };
  const goHome = () => {
    setLocked(false);
    setApp(null);
  };

  // Swiping up unlocks from anywhere on the lock screen, its buttons and the Home bar included.
  const swipe = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const swallowClick = useRef(false);

  useEffect(() => {
    if (locked) return;
    const id = setTimeout(() => setHomeReady(true), UNLOCK_MS);
    return () => clearTimeout(id);
  }, [locked]);

  useEffect(() => {
    const onResize = () => setSize(measure());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Arriving, and each view after, lands keyboard focus on its main control; closing an app, on its icon.
  useEffect(() => {
    if (!ready || (!app && !locked && !homeReady)) return;
    const root = rootRef.current;
    const view = root?.querySelector(`[data-view=${app ? "app" : locked ? "lock" : "home"}]`);
    const icon = !app && lastApp.current ? view?.querySelector<HTMLElement>(`[data-app=${lastApp.current}]`) : null;
    (icon ?? view?.querySelector<HTMLElement>("[data-autofocus]") ?? root)?.focus({ preventScroll: true });
  }, [ready, app, locked, homeReady]);

  const escRef = useRef(() => {});
  useEffect(() => {
    escRef.current = () => (app ? setApp(null) : onExit());
  });
  useEffect(() => {
    if (!ready) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") escRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ready]);

  return (
    <div
      ref={rootRef}
      role="region"
      aria-label="Phone"
      tabIndex={-1}
      inert={!ready}
      onPointerDown={(e) => {
        swallowClick.current = false;
        swipe.current = locked ? { x: e.clientX, y: e.clientY, moved: false } : null;
      }}
      onPointerMove={(e) => {
        const s = swipe.current;
        if (!s || s.moved || Math.hypot(e.clientX - s.x, e.clientY - s.y) < 8) return;
        // A drag, not a click: follow it off the screen, and keep it from pressing what it started on.
        s.moved = swallowClick.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerUp={(e) => {
        const s = swipe.current;
        swipe.current = null;
        if (s?.moved && isUnlockSwipe(e.clientX - s.x, e.clientY - s.y)) goHome();
      }}
      onPointerCancel={() => {
        swipe.current = null;
      }}
      onClickCapture={(e) => {
        // detail 0 is a keyboard click.
        if (!swallowClick.current || e.detail === 0) return;
        swallowClick.current = false;
        e.preventDefault();
        e.stopPropagation();
      }}
      className={`relative overflow-hidden bg-background text-text-primary outline-none transition-opacity ease-in-out motion-reduce:transition-none ${
        visible ? "opacity-100 delay-600 duration-450 starting:opacity-0" : "opacity-0 duration-350"
      }`}
      // Rounded like the modelled glass (0.016 on 0.148, PHONE_SCREEN in lib/room.ts).
      style={{ width, height, borderRadius: (width * 0.016) / 0.148 }}
    >
      <PhoneHome name={name} photo={photo} status={status} apps={apps} inert={!homeReady || app != null} onOpen={open} />
      <PhoneLock
        name={name}
        time={time}
        date={date}
        zone={zoneLabel(zone)}
        status={status}
        blurb={contact?.blurb}
        apps={apps}
        locked={locked}
        onUnlock={goHome}
        onOpen={open}
      />
      {shown && (shown === "services" || contact?.email) && (
        <GrowLayer
          key={shown}
          open={app != null}
          seconds={APP_GROW_S}
          origin={(layer) =>
            layer.parentElement?.querySelector(app && fromLock ? `[data-app-lock=${shown}]` : `[data-app=${shown}] > :first-child`) ?? null
          }
          view={() => rootRef.current}
          cover={<AppCover app={{ kind: shown }} />}
          onClosed={() => setShown(null)}
          // As round as the glass, in shares of the layer, so it stays round while it grows.
          className="rounded-[10.8%/5.1%] bg-background"
        >
          <div data-view="app" className="flex h-full flex-col pt-8 pb-6">
            {shown === "services" && (
              <ServicesApp services={services ?? []} onMessage={contact?.email ? () => open("messages") : undefined} onBack={goHome} />
            )}
            {shown === "messages" && contact?.email && (
              <MessagesApp
                name={name}
                email={contact.email}
                blurb={contact.blurb}
                photo={photo}
                sent={sent}
                onSent={(text) => setSent((s) => [...s, text])}
                onBack={goHome}
              />
            )}
            {shown === "mail" && contact?.email && <MailApp email={contact.email} onBack={goHome} />}
          </div>
        </GrowLayer>
      )}

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between px-5 pt-2.5 font-mono text-[11px] text-text-primary/80">
        <span>{locked ? "" : time}</span>
        <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-primary" />
      </div>
      <button type="button" aria-label="Home" onClick={goHome} className="absolute bottom-0 left-1/2 touch-none -translate-x-1/2 px-4 py-2.5">
        <span aria-hidden="true" className="block h-1 w-24 rounded-full bg-text-primary/60" />
      </button>
    </div>
  );
}
