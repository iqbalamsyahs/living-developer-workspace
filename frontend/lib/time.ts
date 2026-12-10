/** "HH:mm:ss" (24h, zero padded) for an instant in an IANA time zone. */
export function formatLocalTime(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hourCycle: "h23",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(date);
}

/** Like formatLocalTime, but null for an invalid IANA zone (editor typo) instead of throwing. */
export function tryFormatLocalTime(date: Date, timeZone: string): string | null {
  try {
    return formatLocalTime(date, timeZone);
  } catch {
    return null;
  }
}

/** "Thu, 10 Dec" in the given zone, or null for an invalid zone. */
export function tryFormatLocalDate(date: Date, timeZone: string): string | null {
  try {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short", day: "numeric", month: "short" }).formatToParts(date);
    const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value;
    return `${part("weekday")}, ${part("day")} ${part("month")}`;
  } catch {
    return null;
  }
}

/** Short label for a zone: WIB for Jakarta, otherwise the city part of the IANA name. */
export function zoneLabel(timeZone: string): string {
  return timeZone === "Asia/Jakarta" ? "WIB" : (timeZone.split("/").pop() ?? timeZone).replace(/_/g, " ");
}
