import type { Coordinates, Event } from "./data.ts";
export type EventLocation = Coordinates & { address: string; zip?: string | null };
export function validLocation(point: Coordinates | null): point is Coordinates {
  return Boolean(
    point && Number.isFinite(point.latitude) && Number.isFinite(point.longitude)
    && Math.abs(point.latitude) <= 90 && Math.abs(point.longitude) <= 180,
  );
}

/** Match the public SQL projection: one decimal degree, with no invalid-point fallback. */
export function coarseLocation(point: Coordinates): Coordinates | null {
  if (!validLocation(point)) return null;
  const round = (value: number) => Math.sign(value) * Math.round(Math.abs(value) * 10) / 10 || 0;
  return { latitude: round(point.latitude), longitude: round(point.longitude) };
}

export function eventLocationDisplay(event: Event) {
  if (event.requiresSignIn) {
    return { place: event.publicArea || "Approximate map area", address: "", approximate: true };
  }
  return { place: event.place, address: event.address, approximate: Boolean(event.locationZip || event.approximateLocation) };
}
