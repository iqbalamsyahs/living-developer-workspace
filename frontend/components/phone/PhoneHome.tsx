"use client";

import type { RawImage } from "@/lib/portfolio";
import { initials } from "@/lib/desktop";
import type { PhoneApp, PhoneAppId } from "@/lib/phone";
import { AppTile, appLabel } from "@/components/phone/PhoneIcons";
import { WALLPAPER } from "@/components/phone/PhoneLock";
import { SanityImage } from "@/components/ui/SanityImage";

const ICON = "flex w-full flex-col items-center gap-1.5 rounded-lg focus-visible:outline-2 focus-visible:outline-primary";

interface PhoneHomeProps {
  name: string;
  photo?: RawImage;
  /** Availability line; null hides it. */
  status: string | null;
  apps: PhoneApp[];
  inert: boolean;
  onOpen: (app: PhoneAppId) => void;
}

/** The home screen: who this is, where else to find them, and the two apps in the dock. */
export function PhoneHome({ name, photo, status, apps, inert, onOpen }: PhoneHomeProps) {
  const dock = apps.filter((a) => a.kind !== "social");
  return (
    <div data-view="home" inert={inert} className={`absolute inset-0 flex flex-col px-4 pt-10 pb-8 ${WALLPAPER}`}>
      <div className="flex shrink-0 items-center gap-3 rounded-3xl bg-text-primary/10 p-3">
        {photo?.asset?._ref ? (
          <SanityImage image={photo} width={112} alt="" className="h-14 w-14 shrink-0 rounded-full object-cover" />
        ) : (
          <span aria-hidden="true" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-line font-display text-lg text-primary">
            {initials(name)}
          </span>
        )}
        <div className="min-w-0">
          <p className="truncate font-display text-base text-text-primary">{name}</p>
          {status && (
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-text-primary/80">
              <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
              <span className="truncate">{status}</span>
            </p>
          )}
        </div>
      </div>

      <ul className="grid min-h-0 flex-1 grid-cols-4 content-start gap-x-1 gap-y-5 overflow-y-auto py-6 [scrollbar-color:var(--color-line)_transparent] [scrollbar-width:thin]">
        {apps.map(
          (app, i) =>
            app.kind === "social" && (
              <li key={`${i} ${app.url}`}>
                <a href={app.url} target="_blank" rel="noopener noreferrer" data-autofocus className={`${ICON} [&>:first-child]:w-4/5`}>
                  <AppTile app={app} />
                  <span className="max-w-full truncate text-[11px] text-text-primary/90">{appLabel(app)}</span>
                </a>
              </li>
            ),
        )}
      </ul>

      {dock.length > 0 && (
        <ul className="flex shrink-0 justify-center gap-6 rounded-3xl bg-text-primary/10 px-4 pt-3 pb-2">
          {dock.map((app) => (
            <li key={app.kind} className="w-14">
              <button type="button" data-autofocus data-app={app.kind} onClick={() => onOpen(app.kind)} className={ICON}>
                <AppTile app={app} />
                <span className="text-[11px] text-text-primary/90">{appLabel(app)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
