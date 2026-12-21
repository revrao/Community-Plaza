/** Event-facing dates use the event's own time zone, including in management views. */
export function formatEventDate(value: string, timezone: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: timezone, weekday: "short", month: "short", day: "numeric", year: "numeric",
  }).format(new Date(value));
}

export function formatEventTime(value: string, timezone: string, includeZone = true) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: timezone, hour: "numeric", minute: "2-digit",
    ...(includeZone ? { timeZoneName: "short" } : {}),
  }).format(new Date(value));
}

export function formatEventStart(value: string, timezone: string) {
  return `${formatEventDate(value, timezone)} · ${formatEventTime(value, timezone)}`;
}
