import assert from "node:assert/strict";
import { test } from "node:test";
import { formatEventDate, formatEventStart, formatEventTime } from "../src/lib/event-date.ts";
import { eventFromRow } from "../src/lib/data.ts";

test("event dates and management start labels use the event timezone", () => {
  const instant = "2026-12-21T02:30:00Z";
  const zone = "America/Los_Angeles";
  assert.equal(formatEventDate(instant, zone), "Sun, Dec 20, 2026");
  assert.equal(formatEventTime(instant, zone), "6:30 PM PST");
  assert.equal(formatEventStart(instant, zone), "Sun, Dec 20, 2026 · 6:30 PM PST");
  const event = eventFromRow({ starts_at: instant, ends_at: "2026-12-21T04:30:00Z", timezone: zone });
  assert.equal(event.date, formatEventDate(instant, zone));
  assert.equal(event.time, "6:30 PM – 8:30 PM PST");
});
