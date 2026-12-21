import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { eventDuration } from "../src/lib/data.ts";
import { categories, categoryTextColor } from "../src/lib/categories.ts";

const channels = (hex: string) => hex.slice(1).match(/../g)!.map(c=>parseInt(c,16)/255);
const luminance = (rgb: number[]) => rgb.map(c=>c <= 0.04045 ? c/12.92 : ((c+0.055)/1.055)**2.4).reduce((sum,c,i)=>sum+c*[0.2126,0.7152,0.0722][i],0);

test("card duration uses elapsed scheduled time across overnight and DST boundaries", () => {
  assert.equal(eventDuration({ startsAt: "2026-11-06T18:00:00Z", endsAt: "2026-11-06T18:45:00Z" }), "45 min");
  assert.equal(eventDuration({ startsAt: "2026-11-06T18:00:00Z", endsAt: "2026-11-06T19:00:00Z" }), "1 hr");
  assert.equal(eventDuration({ startsAt: "2026-11-06T23:00:00Z", endsAt: "2026-11-07T01:30:00Z" }), "2 hr 30 min");
  assert.equal(eventDuration({ startsAt: "2026-03-08T01:30:00-08:00", endsAt: "2026-03-08T03:30:00-07:00" }), "1 hr");
  assert.equal(eventDuration({ startsAt: "2026-11-01T01:30:00-07:00", endsAt: "2026-11-01T01:30:00-08:00" }), "1 hr");
});
test("unreliable event durations are omitted rather than guessed", () => {
  for (const endsAt of ["", "invalid", "2026-11-06T18:00:00Z", "2026-11-06T17:00:00Z", "2026-11-06T18:00:30Z"]) assert.equal(eventDuration({ startsAt: "2026-11-06T18:00:00Z", endsAt }), null);
  assert.equal(eventDuration({ startsAt: "invalid", endsAt: "2026-11-06T19:00:00Z" }), null);
});
test("category labels meet AA on white and every selected tint while accent colors remain exact", () => {
  assert.deepEqual(categories.map(c => c.color), ["#059669", "#7C3AED", "#2563EB", "#D97706", "#DC2626", "#DB2777", "#0891B2"]);
  assert.equal(categoryTextColor, "#203536");
  const text = luminance(channels(categoryTextColor));
  for (const category of categories) {
    const alpha = 0x12/255;
    const backgrounds = [[1,1,1], channels(category.color).map(c=>c*alpha+1-alpha)];
    for (const background of backgrounds) assert.ok((luminance(background)+0.05)/(text+0.05) >= 4.5, category.label);
  }
});

test("Community Plaza shared tokens preserve approved colors and contrast", () => {
  const styles = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");
  const tokens = Object.fromEntries(Array.from(styles.matchAll(/--color-([a-z-]+):\s*(#[a-fA-F0-9]{6});/g), match => [match[1], match[2].toUpperCase()]));
  const approved = {
    primary: "#06434A", secondary: "#389B91", surface: "#FFFFFF", selected: "#E8F4F1",
    background: "#F5F8F7", border: "#DCE6E3", text: "#203536",
  };
  for (const [name, value] of Object.entries(approved)) assert.equal(tokens[name], value, name);
  const pairs: Array<[string, string, number]> = [
    ["text", "surface", 4.5], ["text", "background", 4.5], ["text", "selected", 4.5],
    ["muted", "surface", 4.5], ["muted", "background", 4.5], ["muted", "selected", 4.5],
    ["primary", "surface", 4.5], ["primary", "background", 4.5], ["primary", "selected", 4.5],
    ["primary-hover", "surface", 4.5], ["accent-text", "selected", 4.5],
    ["control-border", "surface", 3], ["control-border", "background", 3], ["control-border", "selected", 3],
    ["success", "success-bg", 4.5], ["warning", "warning-bg", 4.5], ["danger", "danger-bg", 4.5],
  ];
  for (const [foreground, background, minimum] of pairs) {
    const levels = [luminance(channels(tokens[foreground])), luminance(channels(tokens[background]))];
    const contrast = (Math.max(...levels) + 0.05) / (Math.min(...levels) + 0.05);
    assert.ok(contrast >= minimum, `${foreground} on ${background}: ${contrast.toFixed(2)} < ${minimum}`);
  }
});
