import { test } from "node:test";
import assert from "node:assert/strict";
import { authLoginHref, eventLoginHref, isEventDestination, registrationErrorMessage, safeNext } from "../src/lib/auth.ts";
import { filterEvents, isPublicEvent } from "../src/lib/data.ts";
import { eventFromPreview } from "../src/lib/event-previews.ts";

const id = "10000000-0000-4000-8000-000000000001";

test("event sign-in links preserve a validated event destination through auth retries", () => {
  const path = `/events/${id}`;
  for (const href of [eventLoginHref(id), authLoginHref(path, "oauth"), authLoginHref(path, "confirmation")]) {
    const url = new URL(href, "https://communityhub.example");
    assert.equal(url.pathname, "/login");
    assert.equal(safeNext(url.searchParams.get("next")), path);
    assert.equal(isEventDestination(path), true);
  }
  for (const next of ["//other.example", "/\\other.example", "https://other.example", "/\n/other.example"]) {
    assert.equal(safeNext(next), "/profile");
  }
  assert.equal(isEventDestination("/events/not-a-uuid"), false);
});

test("event preview conversion only uses public fields and supports discovery filters", () => {
  const row = {
    id, title: "Park cleanup", category: "volunteering" as const,
    starts_at: "2030-01-15T18:00:00Z", ends_at: "2030-01-15T20:00:00Z",
    timezone: "UTC", latitude: 37.3, longitude: -121.9,
    description: "private description", address: "private street", location_name: "private venue",
    external_contact: "private contact", external_website: "https://private.example",
  };
  const event = eventFromPreview(row);
  assert.equal(event.requiresSignIn, true);
  assert.equal(event.approximateLocation, true);
  assert.match(event.place, /^Near /);
  assert.doesNotMatch(JSON.stringify(event), /private/);
  assert.equal(filterEvents([event], "cleanup", ["volunteer"], "any", "5",
    {latitude:37.3,longitude:-121.9}, new Date("2030-01-15")).length, 1);
  assert.equal(filterEvents([event], "private", [], "any", "any", null, new Date("2030-01-15")).length, 0);
});

test("public event projection coarsens incoming coordinates and ignores full-row fields", () => {
  const row = {
    id, title: "Park cleanup", category: "volunteering" as const,
    starts_at: "2030-01-15T18:00:00Z", ends_at: "2030-01-15T20:00:00Z",
    timezone: "UTC", latitude: 37.345678, longitude: -121.945678,
    location_name: "private venue", address: "private street", location_zip: "private ZIP",
    organizer_id: "private owner", organizer_name: "private organizer", description: "private description",
    capacity: 9, image_url: "private cover", external_website: "https://private.example",
    external_contact: "private contact", registration_mode: "view_only",
  };
  const event = eventFromPreview(row);
  assert.deepEqual([event.latitude, event.longitude], [37.3, -121.9]);
  assert.equal(event.publicArea, event.place);
  assert.equal(isPublicEvent(event), true);
  assert.equal(isPublicEvent({ ...event, address: "private street" }), false);
  assert.equal(isPublicEvent({ ...event, latitude: 37.3456 }), false);
  assert.equal(isPublicEvent({ ...event, requiresSignIn: false }), false);
  assert.equal(event.address, "");
  assert.equal(event.capacity, 0);
  assert.doesNotMatch(JSON.stringify(event), /private|37\.345678|121\.945678/);
  assert.throws(() => eventFromPreview({ ...row, latitude: 91 }), /Invalid event preview location/);
  assert.throws(() => eventFromPreview({ ...row, longitude: NaN }), /Invalid event preview location/);
});

test("a locked full-shaped event cannot display or search its private location", async () => {
  const { eventLocationDisplay, coarseLocation } = await import("../src/lib/event-location.ts");
  const event = {
    ...eventFromPreview({ id, title: "Park cleanup", category: "volunteering", starts_at: "2030-01-15T18:00:00Z", ends_at: "2030-01-15T20:00:00Z", timezone: "UTC", latitude: 37.3, longitude: -121.9 }),
    publicArea: undefined, place: "private venue", address: "private street", description: "private description", organizer: "private organizer",
    latitude: 37.345678, longitude: -121.945678,
  };
  assert.deepEqual(eventLocationDisplay(event), { place: "Approximate map area", address: "", approximate: true });
  assert.deepEqual(coarseLocation(event), { latitude: 37.3, longitude: -121.9 });
  assert.equal(filterEvents([event], "private", [], "any", "any", null, new Date("2030-01-15")).length, 0);
  const full = { ...event, requiresSignIn: false, approximateLocation: false };
  assert.equal(eventLocationDisplay(full).address, "private street");
  assert.equal(filterEvents([full], "private", [], "any", "any", null, new Date("2030-01-15")).length, 1);
});

test("legacy registration errors use the current public brand without changing database identifiers", () => {
  assert.equal(registrationErrorMessage("Events with registration history must retain CommunityHub registration."), "Events with registration history must retain Community Plaza registration.");
  assert.equal(registrationErrorMessage("Registration is not available through CommunityHub."), "Registration is not available through Community Plaza.");
  assert.equal(registrationErrorMessage("Invalid registration_mode: communityhub"), "Invalid registration_mode: communityhub");
});
