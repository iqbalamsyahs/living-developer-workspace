"use client";

import { useEffect, useState } from "react";
import { tryFormatLocalTime } from "@/lib/time";

/** Live time in the given zone, "HH:mm:ss" unless `format` says otherwise. Null until mounted, so server and first client render match. */
export function useLocalTime(timeZone: string, format = tryFormatLocalTime): string | null {
  const [time, setTime] = useState<string | null>(null);
  useEffect(() => {
    const tick = () => setTime(format(new Date(), timeZone));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [timeZone, format]);
  return time;
}
