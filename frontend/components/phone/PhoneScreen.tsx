"use client";

import { useEffect, useRef, useState } from "react";
import { LockOpen1Icon } from "@radix-ui/react-icons";
import type { Availability, Contact, RawImage } from "@/lib/portfolio";
import { escapeAction, greeting, phoneApps, phoneSize, type PhoneView } from "@/lib/phone";
import { zoneLabel } from "@/lib/time";
import { useLocalTime } from "@/hooks/useLocalTime";
import { AppTile, appLabel } from "@/components/phone/PhoneIcons";
import { MailApp, MessagesApp } from "@/components/phone/PhoneApps";

interface PhoneScreenProps {
  name: string;
  contact?: Contact;
  availability?: Availability;
  photo?: RawImage;
  /** The phone has been lifted into place: the screen can be used. */
  ready: boolean;
  /** Lit while the phone is held or on its way up; fades out as it is put down. */
  visible: boolean;
  onExit: () => void;
}

const measure = () => phoneSize(window.innerWidth, window.innerHeight);

/**
 * What the 3D phone shows, rendered on its glass by DesktopScene and laid out at its held size so text is 1:1.
 * Every open starts at the lock screen. Owns Esc: an app goes back home, home or lock leaves the phone.
 */
export function PhoneScreen({ name, contact, availability, photo, ready, visible, onExit }: PhoneScreenProps) {
  const [{ width, height }, setSize] = useState(measure);
  const [view, setView] = useState<PhoneView>("lock");
  const [sent, setSent] = useState<string[]>([]);
  const rootRef = useRef<HTMLDivElement>(null);
  const zone = availability?.timezone || "Asia/Jakarta";
  const time = useLocalTime(zone)?.slice(0, 5);
  const apps = phoneApps(contact);
  const hasMessages = apps.some((a) => a.kind === "messages");

  useEffect(() => {
    const onResize = () => setSize(measure());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Arriving, and each view after, lands keyboard focus on its main control.
  useEffect(() => {
    if (!ready) return;
    const root = rootRef.current;
    (root?.querySelector<HTMLElement>("[data-autofocus]") ?? root)?.focus({ preventScroll: true });
  }, [view, ready]);

  const escRef = useRef(() => {});
  useEffect(() => {
    escRef.current = () => (escapeAction(view) === "home" ? setView("home") : onExit());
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
      className={`relative flex flex-col overflow-hidden bg-background text-text-primary outline-none transition-opacity ease-in-out motion-reduce:transition-none ${
        visible ? "opacity-100 delay-600 duration-450 starting:opacity-0" : "opacity-0 duration-350"
      }`}
      // Rounded like the modelled glass (0.016 on 0.148, PHONE_SCREEN in lib/room.ts).
      style={{ width, height, borderRadius: (width * 0.016) / 0.148 }}
    >
      <div className="flex shrink-0 items-center justify-between px-5 pt-2.5 pb-1 font-mono text-[11px] text-text-secondary">
        <span>{view === "lock" ? "" : time}</span>
        <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-primary" />
      </div>

      <div className="flex min-h-0 flex-1 flex-col">
        {view === "lock" && (
          <div className="flex flex-1 flex-col items-center px-5 pt-8">
            <p className="font-display text-6xl leading-none tabular-nums text-text-primary">{time ?? "--:--"}</p>
            <p className="mt-2 font-mono text-xs text-text-secondary">{zoneLabel(zone)}</p>
            {availability?.isAvailable && (
              <p className="mt-4 flex items-center gap-2 rounded-full border border-line px-3 py-1 text-xs text-text-secondary">
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-primary" />
                {availability.statusText || "Available for work"}
              </p>
            )}
            {hasMessages && (
              <button
                type="button"
                data-autofocus
                onClick={() => setView("messages")}
                className="mt-8 w-full rounded-2xl bg-surface/90 p-3 text-left transition-colors hover:bg-line"
              >
                <span className="block font-display text-sm text-text-primary">New message from {name}</span>
                <span className="mt-0.5 line-clamp-1 block text-xs text-text-secondary">{greeting(contact?.blurb)}</span>
              </button>
            )}
            <button
              type="button"
              {...(hasMessages ? {} : { "data-autofocus": true })}
              onClick={() => setView("home")}
              className="mt-auto mb-6 flex items-center gap-2 rounded-full border border-line px-4 py-2 text-sm text-text-primary hover:border-primary"
            >
              <LockOpen1Icon aria-hidden="true" />
              Unlock
            </button>
          </div>
        )}

        {view === "home" && (
          <ul className="grid grid-cols-4 content-start gap-x-3 gap-y-5 px-5 pt-6">
            {apps.map((app, i) => {
              const label = appLabel(app);
              const body = (
                <>
                  <AppTile app={app} />
                  <span className="truncate text-[11px] text-text-secondary">{label}</span>
                </>
              );
              const cls = "flex w-full flex-col items-center gap-1.5 rounded-lg focus-visible:outline-2 focus-visible:outline-primary";
              return (
                <li key={app.kind === "social" ? app.url : app.kind}>
                  {app.kind === "social" ? (
                    <a href={app.url} target="_blank" rel="noopener noreferrer" className={cls} {...(i === 0 ? { "data-autofocus": true } : {})}>
                      {body}
                    </a>
                  ) : (
                    <button type="button" onClick={() => setView(app.kind)} className={cls} {...(i === 0 ? { "data-autofocus": true } : {})}>
                      {body}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {view === "messages" && contact?.email && (
          <MessagesApp name={name} email={contact.email} blurb={contact.blurb}
            photo={photo}
            sent={sent}
            onSent={(text) => setSent((s) => [...s, text])}
            onBack={() => setView("home")}
          />
        )}
        {view === "mail" && contact?.email && <MailApp email={contact.email} onBack={() => setView("home")} />}
      </div>

      <button type="button" aria-label="Home" onClick={() => setView("home")} className="flex shrink-0 justify-center py-2.5">
        <span aria-hidden="true" className="h-1 w-24 rounded-full bg-text-secondary/60" />
      </button>
    </div>
  );
}
