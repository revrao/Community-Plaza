// Isolated browser regression fixture. Usage: node scripts/test-event-access-ui.mjs /path/to/installed/playwright
// Copies application source and public assets; replaces only the Supabase transport in the temporary copy.
// No environment files, external service requests, real accounts or database writes.
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { cp, mkdir, mkdtemp, symlink, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import assert from "node:assert/strict";

const root = process.cwd();
const require = createRequire(import.meta.url);
const dependencyRoot = path.resolve(process.argv[2] || root);
const { chromium, expect } = require(require.resolve("@playwright/test", { paths: [dependencyRoot] }));
const AxeBuilder = process.env.PLAZA_AXE === "1" ? require(require.resolve("@axe-core/playwright", { paths: [dependencyRoot] })).default : null;
const accessibilityIssues = [];
async function auditAccessibility(page, label) {
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${label}: document horizontal overflow`);
  if (!AxeBuilder) return;
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  for (const violation of violations) accessibilityIssues.push({ label, id: violation.id, nodes: violation.nodes.map(node => ({ target: node.target, summary: node.failureSummary })) });
  console.log(`Accessibility ${label}: ${violations.length} violations`);
}
const temp = await mkdtemp(path.join(tmpdir(), "plaza-event-access-"));
const previewDir = process.argv[3];
if (previewDir) await mkdir(previewDir, { recursive: true });
const port = 3131, base = `http://127.0.0.1:${port}`;
const id = "10000000-0000-4000-8000-000000000001";
const member = "10000000-0000-4000-8000-000000000050";
const privateVenue = "FIXTURE-PRIVATE-VENUE";
const privateAddress = "FIXTURE-PRIVATE-ADDRESS";
const privateCover = "20000000-0000-4000-8000-000000000001";
const publicCover = "30000000-0000-4000-8000-000000000002";
const privateFields = /FIXTURE-PRIVATE|37\.345678|121\.945678|20000000-0000-4000-8000-000000000001/;
let server, browser;
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
let checks = 0;
const passed = label => { checks++; console.log(`PASS: ${label}`); };
try {
  for (const name of ["src", "public", "package.json", "next.config.ts", "tsconfig.json", "postcss.config.mjs", "next-env.d.ts"]) {
    await cp(path.join(root, name), path.join(temp, name), { recursive: true });
  }
  await symlink(path.join(root,"node_modules"), path.join(temp,"node_modules"), "dir");
  // The fixture bypasses the proxy because its transport would otherwise require a real Supabase URL.
  await rm(path.join(temp,"src/proxy.ts"));
  await writeFile(path.join(temp,"src/lib/supabase/server.ts"), `import { cookies, headers } from "next/headers";
const member=${JSON.stringify(member)};
const privateId=${JSON.stringify(id)};
const publicId="10000000-0000-4000-8000-000000000002";
const row={id:privateId,title:"Fixture park cleanup",category:"volunteering",starts_at:new Date(Date.now()+86400000).toISOString(),ends_at:new Date(Date.now()+93600000).toISOString(),timezone:"UTC",latitude:37.345678,longitude:-121.945678,location_name:${JSON.stringify(privateVenue)},address:${JSON.stringify(privateAddress)},description:"FIXTURE-PRIVATE-DESCRIPTION",organizer_id:member,organizer_name:"FIXTURE-PRIVATE-ORGANIZER",capacity:20,status:"approved",external_contact:"FIXTURE-PRIVATE-CONTACT",external_website:"https://private.example.test",location_zip:"12345"};
const rows=[row,{...row,id:publicId,title:"Fixture public photo event"}];
function client(signedIn:boolean, demoAdmin=false){return {
 auth:{getUser:async()=>({data:{user:signedIn?{id:member}:null},error:(await headers()).get("x-fixture-mode")==="auth-error"?{message:"verification failed"}:null})},
 rpc:async(name:string,args:any={})=>{
  const mode=(await headers()).get("x-fixture-mode");
  if(name==="discover_events") return mode==="legacy"?{error:{code:"PGRST202",message:"missing function"},data:null}:mode==="denied"?{error:{code:"42501",message:"denied"},data:null}:{error:null,data:rows};
  if(name==="event_cover_access") {
    const status=args.p_event_id===publicId&&args.p_version===${JSON.stringify(publicCover)}?"public":args.p_event_id===privateId&&args.p_version===${JSON.stringify(privateCover)}?"signed_in":null;
    return {error:null,data:status&&(args.p_review?(signedIn&&demoAdmin):status==="public"||signedIn)?status:null};
  }
  if(name==="event_cover_versions")return {error:null,data:[{event_id:publicId,version:${JSON.stringify(publicCover)}},...(signedIn?[{event_id:privateId,version:${JSON.stringify(privateCover)}}]:[])]};
  return {error:null,data:null};
 },
 from:(table:string)=>{if(table==="user_roles")return {select:()=>({eq:()=>({maybeSingle:async()=>({data:signedIn?{role:demoAdmin?"admin":"member"}:null,error:null})})})};if(table!=="event_previews"&&table!=="event_list")throw Error("unexpected table");if(!signedIn&&table==="event_list")throw Error("anonymous full-table access");return {select:()=>({order:async()=>({data:rows,error:null}),eq:(_key:string,value:string)=>({gt:()=>({order:async()=>({data:rows,error:null})}),maybeSingle:async()=>({data:rows.find(r=>r.id===value),error:null})})})}}
};}
export async function serverClient(){const jar=await cookies();return client(jar.get("fixture-user")?.value===member,jar.get("fixture-demo-admin")?.value==="yes")}
export function anonymousServerClient(){return client(false)}
`);
  await writeFile(path.join(temp,"src/lib/supabase/browser.ts"), `"use client";
const member=${JSON.stringify(member)};
let listeners=new Set<(event:string,session:any)=>void>();
let installed=false;let expires=Math.floor(Date.now()/1000)+3600;let verifyDelay=0;let expiry:ReturnType<typeof setTimeout>|undefined;
const hasUser=()=>typeof document!=="undefined"&&document.cookie.split("; ").includes("fixture-user="+member);
const user=()=>hasUser()?{id:member,email:"fixture@example.test"}:null;
const session=()=>user()?{user:user(),expires_at:expires}:null;
function emit(event:string){for(const listener of listeners)listener(event,session())}
function cookie(value:boolean){document.cookie="fixture-user="+(value?member:"")+"; Path=/; SameSite=Lax"+(value?"":"; Max-Age=0")}
function broadcast(event:string){localStorage.setItem("fixture-auth-event",JSON.stringify({event,nonce:Date.now()}));emit(event)}
function install(){if(installed||typeof window==="undefined")return;installed=true;window.addEventListener("storage",e=>{if(e.key==="fixture-auth-event"&&e.newValue)emit(JSON.parse(e.newValue).event)});(window as any).fixtureAuth={expire:()=>{clearTimeout(expiry);expires=Math.ceil(Date.now()/1000)+1;emit("TOKEN_REFRESHED");expiry=setTimeout(()=>cookie(false),600)},removeCookie:()=>cookie(false),delay:(ms:number)=>{verifyDelay=ms},signIn:()=>{expires=Math.floor(Date.now()/1000)+3600;cookie(true);broadcast("SIGNED_IN")}}}
export function browserClient(){install();return {auth:{
 getUser:async()=>{const captured=user();if(verifyDelay)await new Promise(r=>setTimeout(r,verifyDelay));return {data:{user:captured},error:captured?null:{message:"session missing"}}},
 onAuthStateChange:(fn:any)=>{listeners.add(fn);const timer=setTimeout(()=>fn("INITIAL_SESSION",session()),0);return {data:{subscription:{unsubscribe:()=>{clearTimeout(timer);listeners.delete(fn)}}}}},
 signOut:async()=>{cookie(false);broadcast("SIGNED_OUT");return {error:null}},
 signInWithPassword:async()=>{cookie(true);broadcast("SIGNED_IN");return {error:null,data:{session:session()}}}
 },from:(table:string)=>{const result=()=>({error:null,data:table==="profiles"?{id:member,display_name:"Fixture Member",interests:[],leaderboard_visible:false}:table==="user_roles"?{role:"member"}:null});const chain={select:()=>chain,eq:()=>chain,single:async()=>result(),maybeSingle:async()=>result()};return chain},rpc:async(name:string)=>({error:null,data:name==="event_availability"?10:[]})}}
`);
  const sharp = require("sharp");
  const fixtureImage = await sharp({ create: { width: 88, height: 88, channels: 3, background: "#E8F4F1" } }).webp().toBuffer();
  await writeFile(path.join(temp,"src/lib/supabase/event-cover-storage.ts"), `export function eventCoverStorage(){return {storage:{from:()=>({download:async()=>({data:new Blob([Buffer.from(${JSON.stringify(fixtureImage.toString('base64'))},"base64")],{type:"image/webp"}),error:null})})}}}`);
  let logs = "";
  server = spawn(process.execPath, [path.join(root,"node_modules/next/dist/bin/next"), "dev", "--webpack", "--hostname", "127.0.0.1", "--port", String(port)], {
    cwd: temp, env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN: "", NEXT_PUBLIC_MAPBOX_TOKEN: "", NEXT_PUBLIC_SUPABASE_URL: "", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "", SUPABASE_EVENT_COVER_SERVICE_KEY: "fixture-only" }, stdio: ["ignore","pipe","pipe"],
  });
  server.stdout.on("data", b => logs += b); server.stderr.on("data", b => logs += b);
  for(let i=0;i<90;i++){try{if((await fetch(base+"/api/events/discover")).ok)break;}catch{}await delay(300);if(i===89)throw Error(logs);}
  browser = await chromium.launch({channel:process.platform==="darwin"?"chrome":undefined,headless:true});
  const context = await browser.newContext({viewport:{width:1280,height:900}});
  await context.route("**/*", route => new URL(route.request().url()).origin===base ? route.continue() : route.abort());
  const probe = (url, mode="") => context.request.get(base+url,{headers:{"x-fixture-mode":mode},maxRedirects:0});
  for (const mode of ["", "legacy"]) {
    const response = await probe("/api/events/discover?date=any",mode);
    assert.equal(response.status(),200);
    const json=await response.json();assert.equal(json.viewerId,null);assert.equal(json.events[0].address,"");assert.equal(json.events[0].latitude,37.3);assert.equal(json.events[0].longitude,-121.9);assert(!privateFields.test(JSON.stringify(json)));assert.match(response.headers()["cache-control"],/private, no-store/);
    if(!mode)assert(json.events.some(e=>e.cover?.includes(publicCover)));
    assert.equal((await (await probe("/api/events/search?q=FIXTURE-PRIVATE",mode)).json()).total,0);
    passed(`${mode||"normal"} anonymous API, search and coarse projection`);
  }
  const denied=await probe("/api/events/discover","denied");assert.equal(denied.status(),503);assert.deepEqual((await denied.json()).events,[]);passed("permission error fails closed");
  const publicImagePath=`/api/event-covers/10000000-0000-4000-8000-000000000002/${publicCover}/thumb-fit-1`;
  const privateImagePath=`/api/event-covers/${id}/${privateCover}/thumb-fit-1`;
  const publicImage=await probe(publicImagePath);assert.equal(publicImage.status(),200);assert.match(publicImage.headers()["cache-control"],/private, no-cache/);assert.equal(publicImage.headers()["content-type"],"image/webp");
  const conditional=await context.request.get(base+publicImagePath,{headers:{"if-none-match":publicImage.headers().etag}});assert.equal(conditional.status(),304);
  assert.equal((await probe(privateImagePath)).status(),404);assert.equal((await probe(privateImagePath+"?review=1")).status(),404);
  assert.equal((await probe(publicImagePath.replace("thumb-fit-1","invalid"))).status(),404);
  passed("actual cover delivery route denies private and invalid guest requests and revalidates public images");
  for (const url of ["/organizer", "/admin", "/admin/events", "/demo"]) assert.equal((await probe(url)).status(),307);
  const publicHtml=await (await probe("/")).text();assert(!privateFields.test(publicHtml));
  assert.equal((await probe(`/events/${id}`)).status(),307);passed("anonymous SSR and direct detail gate");
  const page=await context.newPage();
  const screenshot = async name => { if (previewDir) { await page.evaluate(async()=>{await Promise.race([Promise.all(Array.from(document.images,img=>img.decode().catch(()=>{}))),new Promise(resolve=>setTimeout(resolve,1200))]);}); await page.screenshot({path:path.join(previewDir,name+".png"),fullPage:false}); } };
  await page.goto(base+"/");await expect(page.getByRole("region",{name:"Map fallback"})).toContainText("Approximate location");await expect(page.locator("body")).not.toContainText(privateAddress);passed("anonymous map fallback displays only the public area");
  await expect(page.locator(`img.custom-cover-thumb[src*="${publicCover}"]`)).toBeVisible();
  await expect(page.locator(`img[src*="${privateCover}"]`)).toHaveCount(0);
  await auditAccessibility(page,"guest Explore desktop");
  await screenshot("explore-guest-desktop");
  await page.setViewportSize({width:1680,height:1000});
  assert(await page.locator(".explore-discovery").evaluate(e=>e.getBoundingClientRect().width)<=1360);
  await screenshot("explore-wide-desktop"); await page.setViewportSize({width:1280,height:900});
  await expect(page.locator(".discovery-map-heading").getByRole("button",{name:"Expand map"})).toBeVisible();
  assert.equal(await page.getByRole("combobox",{name:"Search events"}).count(),0);
  await page.getByRole("region",{name:"Map fallback"}).getByRole("button",{name:"Fixture park cleanup"}).click();
  await expect(page.locator(".discovery-listing[data-selected=true]")).toHaveCount(1); await expect(page.locator(".map-popover")).toContainText("Fixture park cleanup");
  await page.getByRole("button",{name:"Close preview"}).click();
  const defaultHeight = await page.locator(".map-pane").evaluate(e=>e.getBoundingClientRect().height);
  await page.getByRole("button",{name:"Expand map"}).click(); await expect(page.locator("#explore-results")).toBeHidden();
  assert(await page.locator(".map-pane").evaluate(e=>e.getBoundingClientRect().height)>defaultHeight);
  await screenshot("explore-expanded-desktop"); await page.getByRole("button",{name:"Show events"}).click();
  await page.locator(".category-filter summary").click();
  await page.getByRole("checkbox",{name:"Volunteering"}).check(); await page.getByRole("checkbox",{name:"Community Events"}).check();
  await expect(page.locator(".category-filter summary")).toContainText("2 categories"); await page.locator(".category-filter summary").click();
  await page.getByRole("button",{name:"Remove Community Events filter"}).click(); await page.getByRole("button",{name:"Reset filters"}).click();
  await expect(page.locator(".category-filter summary")).toContainText("All categories");
  await page.locator("#date").selectOption("week");
  await page.locator(".distance-filter summary").click(); await page.locator("#distance").selectOption("10");
  await expect(page.locator(".distance-filter summary")).toContainText("Within 10 mi"); await page.locator(".distance-filter summary").click();
  await expect(page.locator("#date")).toHaveValue("week"); await page.getByRole("button",{name:"Reset filters"}).click();
  await expect(page.locator("#date")).toHaveValue("any"); await expect(page.locator(".distance-filter summary")).toContainText("Any distance");
  await expect(page.getByRole("region",{name:"Map fallback"})).toContainText("Approximate location");
  await page.setViewportSize({width:390,height:844}); await expect(page.locator("#explore-results")).toBeVisible(); await auditAccessibility(page,"guest Explore mobile"); await screenshot("explore-guest-mobile");
  await page.getByRole("button",{name:"Show map"}).click(); await expect(page.getByRole("region",{name:"Map fallback"})).toBeVisible(); await screenshot("explore-mobile-map");
  const fallback=page.getByRole("region",{name:"Map fallback"});
  await fallback.locator(".map-coordinate-disclosure summary").click();
  assert(await fallback.evaluate(e=>e.scrollHeight>e.clientHeight));
  await fallback.getByRole("spinbutton",{name:"Location latitude"}).fill("91");
  await fallback.getByRole("spinbutton",{name:"Location longitude"}).fill("-121.9");
  await fallback.getByRole("button",{name:"Use these coordinates"}).click();
  await expect(fallback.getByRole("alert")).toContainText("Enter valid latitude and longitude");
  await fallback.getByRole("spinbutton",{name:"Location latitude"}).fill("37.3");
  await fallback.getByRole("button",{name:"Use these coordinates"}).click();
  await expect(page.getByRole("status").filter({hasText:"Distance is measured"})).toBeVisible();
  await fallback.locator(".map-diagnostics summary").click();
  await expect(fallback.getByText("Diagnostic code: configuration")).toBeVisible();
  await fallback.locator(".map-coordinate-disclosure summary").click();
  await fallback.getByRole("button",{name:"Use these coordinates"}).scrollIntoViewIfNeeded();
  await screenshot("explore-mobile-coordinates");
  await page.locator(".category-legend summary").click(); await expect(page.locator(".category-legend ul")).toBeVisible();
  await page.locator(".category-legend summary").click();
  await page.getByRole("button",{name:"Reset filters"}).click();
  await page.getByRole("button",{name:"Show list"}).click(); await expect(page.locator("#explore-results")).toBeVisible();
  await page.setViewportSize({width:1280,height:900}); passed("compact map expansion, mobile map/list, multi-category, date and distance filters, scrollable coordinate controls, diagnostics, legend and reset");
  const signIn=async p=>{await p.waitForFunction(()=>Boolean(window.fixtureAuth));await p.evaluate(()=>window.fixtureAuth.signIn());await expect(p.getByRole("button",{name:"Open account menu"})).toBeVisible({timeout:15000});};
  const expectMember=async p=>{await expect(p.getByRole("region",{name:"Map fallback"})).toContainText(privateAddress,{timeout:15000});};
  const expectGuest=async p=>{await expect(p.getByRole("link",{name:"Log In",exact:true})).toBeVisible({timeout:15000});await expect(p.locator("body")).not.toContainText(privateAddress);};
  await signIn(page);await expectMember(page); await screenshot("explore-member-desktop");
  await expect(page.locator(`img.custom-cover-thumb[src*="${privateCover}"]`)).toBeVisible();
  const memberImage=await probe(privateImagePath); assert.equal(memberImage.status(),200);assert.match(memberImage.headers()["cache-control"],/private, no-store/);
  assert.equal((await probe(privateImagePath+"?review=1")).status(),404);
  passed("production thumbnails retain audience-specific delivery; signed-in cover is not cacheable");
  await page.setViewportSize({width:390,height:844}); await expect(page.locator("#explore-results")).toBeVisible(); await screenshot("explore-member-mobile"); await page.setViewportSize({width:1280,height:900});
  const memberData=await (await probe("/api/events/discover")).json();assert.equal(memberData.viewerId,member);assert.equal(memberData.events[0].address,privateAddress);assert.equal(memberData.events[0].latitude,37.345678);assert(memberData.events[0].cover.includes(privateCover));
  const failedAuth=await (await probe("/api/events/discover","auth-error")).json();assert.equal(failedAuth.viewerId,null);assert(!privateFields.test(JSON.stringify(failedAuth)));passed("verified member receives full event; failed user verification uses cookie-free anonymous transport");
  // Revalidation of the same viewer also retires earlier response generations, without navigation.
  let releaseRevision, startRevision; const revisionHold = new Promise(resolve => releaseRevision = resolve);
  const revisionStarted = new Promise(resolve => startRevision = resolve); let revisionCalls = 0;
  const oldRevision = { ...memberData, events: memberData.events.map(event => ({ ...event, address: "FIXTURE-STALE-REVISION" })) };
  const revisionRoute = async route => {
    if (++revisionCalls === 1) { startRevision(); await revisionHold; await route.fulfill({ json: oldRevision }).catch(() => {}); }
    else await route.fulfill({ json: memberData });
  };
  await page.route("**/api/events/discover?date=week", revisionRoute);
  await page.locator("#date").selectOption("week"); await revisionStarted;
  await page.evaluate(() => { window.fixtureAuth.delay(450); window.dispatchEvent(new Event("focus")); });
  await expect(page.locator(".map-pane")).toBeHidden(); releaseRevision();
  await page.evaluate(() => window.fixtureAuth.delay(0)); await expectMember(page);
  await expect(page.locator("body")).not.toContainText("FIXTURE-STALE-REVISION");
  await page.unroute("**/api/events/discover?date=week", revisionRoute); await page.locator("#date").selectOption("any"); await expectMember(page);
  passed("same-viewer revalidation retires an in-flight response generation");
  // A response captured as a member is deliberately delivered to a guest later.
  await page.goto(base+"/image-credits");
  await expect(page.getByRole("button",{name:"Open account menu"})).toBeVisible();
  const header=page.getByRole("combobox",{name:"Search events"});await header.fill("Fixture park");await expect(page.getByRole("listbox",{name:"Matching events"}).getByRole("option").first()).toContainText(privateVenue);
  await page.goto(base+"/"); await expectMember(page);
  let release; const hold=new Promise(resolve=>release=resolve);let started;const requestStarted=new Promise(resolve=>started=resolve);
  const delayed=async route=>{started();await hold;await route.fulfill({json:memberData}).catch(()=>{});};
  await page.route("**/api/events/discover?date=week",delayed);await page.locator("#date").selectOption("week");await requestStarted;
  // Normal sign-out uses the real account menu and old responses must not populate the public screen.
  await page.getByRole("button",{name:"Open account menu"}).click();await page.getByRole("menuitem",{name:"Sign Out"}).click();await expectGuest(page);release();await page.unroute("**/api/events/discover?date=week",delayed);await expect(page.locator("body")).not.toContainText(privateVenue);passed("explicit sign-out cancels an in-flight authenticated event response");
  // Prove a mismatched audience is rejected even when the request was started after logout.
  await page.route("**/api/events/discover?date=week",route=>route.fulfill({json:memberData}));await page.locator("#date").selectOption("week");await expect(page.getByText("Unable to verify this event list. Please try again.")).toBeVisible();await expect(page.locator("body")).not.toContainText(privateAddress);await page.unroute("**/api/events/discover?date=week");
  await page.goto(base+"/image-credits");
  await expectGuest(page);
  await page.route("**/api/events/search?*",route=>route.fulfill({json:{viewerId:member,events:[{id,title:"Fixture park cleanup",place:privateVenue,date:"Tomorrow"}],total:1}}));await page.getByRole("combobox",{name:"Search events"}).fill("Fixture park");await expect(page.getByText("Unable to search right now. Please try again.")).toBeVisible();await expect(page.getByRole("listbox",{name:"Matching events"}).getByRole("option")).toHaveCount(0);await page.unroute("**/api/events/search?*");passed("mismatched discovery and search audiences cannot populate a signed-out UI");
  await page.goto(base+"/"); await expectGuest(page);
  await page.route("**/api/events/discover?date=month",route=>route.fulfill({json:{...memberData,viewerId:null}}));await page.locator("#date").selectOption("month");await expect(page.getByText("Unable to verify this event list. Please try again.")).toBeVisible();await expect(page.locator("body")).not.toContainText(privateAddress);await page.unroute("**/api/events/discover?date=month");passed("malformed anonymous payload with full member rows is rejected");
  await page.goto(base+"/");await signIn(page);await expectMember(page);
  await page.goto(base+"/image-credits");
  await expect(page.getByRole("button",{name:"Open account menu"})).toBeVisible();
  // Capture a member search request in flight, then cause a cross-tab sign out.
  let finishSearch, startedSearch;const searchHold=new Promise(r=>finishSearch=r);const searchStarted=new Promise(r=>startedSearch=r);
  await page.route("**/api/events/search?*",async route=>{startedSearch();await searchHold;await route.fulfill({json:{viewerId:member,events:[{id,title:"Fixture park cleanup",place:privateVenue,date:"Tomorrow"}],total:1}}).catch(()=>{});});
  await page.getByRole("combobox",{name:"Search events"}).fill("Fixture park");await searchStarted;
  const other=await context.newPage();await other.goto(base+"/");await expect(other.getByRole("button",{name:"Open account menu"})).toBeVisible();await other.getByRole("button",{name:"Open account menu"}).click();await other.getByRole("menuitem",{name:"Sign Out"}).click();await expectGuest(page);finishSearch();await page.unroute("**/api/events/search?*");await expect(page.getByRole("listbox",{name:"Matching events"}).getByRole("option")).toHaveCount(0);await expect(page.locator("body")).not.toContainText(privateVenue);passed("cross-tab sign-out clears pending search and private map/list results");await other.close();
  await signIn(page);await expectMember(page);await page.evaluate(()=>window.fixtureAuth.expire());await expectGuest(page);await expect(page.getByRole("region",{name:"Map fallback"})).toContainText("Approximate location",{timeout:15000});passed("session expiry revalidates even without a SIGNED_OUT event");
  await signIn(page);await expectMember(page);await page.getByRole("link",{name:/Fixture park cleanup/}).first().click();await page.waitForURL(`**/events/${id}`);await expect(page.locator(".event-detail-page")).toBeVisible({timeout:15000});await expect(page.locator(".event-detail-page")).toContainText(privateAddress);
  await page.getByRole("link",{name:/Back to Explore/}).click();await page.waitForURL(base+"/");await expectMember(page);
  await page.getByRole("button",{name:"Open account menu"}).click();await page.getByRole("menuitem",{name:"Sign Out"}).click();await expectGuest(page);
  await page.goBack().catch(()=>{});await expect(page.locator("body")).not.toContainText(privateAddress);await expect(page.locator("body")).not.toContainText(privateVenue);
  await page.goForward().catch(()=>{});await expect(page.locator("body")).not.toContainText(privateAddress);passed("browser back/forward after sign-out never renders cached private details");
  await page.goto(base+"/");await signIn(page);await expectMember(page);
  await page.evaluate(()=>{window.dispatchEvent(new PageTransitionEvent("pagehide",{persisted:true}));window.fixtureAuth.removeCookie()});await expect(page.locator("body")).not.toContainText(privateAddress);await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent("pageshow",{persisted:true})));await expectGuest(page);passed("simulated persisted pagehide/pageshow restoration invalidates previously authorized data");
  await page.goto(base+"/"); await signIn(page); await expectMember(page);
  for (const [shape,width,height] of [["landscape",900,500],["portrait",500,800],["square",650,650]]) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#E8F4F1"/><rect x="12" y="12" width="${width-24}" height="${height-24}" rx="8" fill="none" stroke="#06434A" stroke-width="8"/><text x="50%" y="45%" text-anchor="middle" fill="#06434A" font-size="36" font-family="sans-serif" font-weight="bold">COMMUNITY EVENT</text><text x="50%" y="55%" text-anchor="middle" fill="#06434A" font-size="24" font-family="sans-serif">${shape.toUpperCase()} · fictional artwork</text></svg>`;
    const bytes=await sharp(Buffer.from(svg)).webp().toBuffer();
    const coverPattern=`**/api/event-covers/${id}/${privateCover}/detail`;
    await page.route(coverPattern, route=>route.fulfill({body:bytes,contentType:"image/webp"}));
    await page.goto(base+`/events/${id}`); await expect(page.locator(".event-detail-page")).toBeVisible({timeout:15000});
    const image=page.locator(".custom-cover-detail"); await image.evaluate(e=>e.decode());
    assert.equal(await image.evaluate(e=>getComputedStyle(e).objectFit),"contain");
    assert.deepEqual(await image.evaluate(e=>[e.naturalWidth,e.naturalHeight]),[width,height]);
    await expect(page.locator(".event-capacity")).toContainText("20");
    await expect(page.locator(".event-capacity")).toContainText("Capacity");
    await expect(page.getByRole("heading",{name:"About this event"})).toBeVisible();
    await screenshot(`detail-${shape}-desktop`); const enlarge=page.getByRole("button",{name:"Enlarge cover"});
    await enlarge.focus(); await page.keyboard.press("Enter"); await expect(page.getByRole("dialog")).toBeVisible();
    assert.equal(await page.getByRole("dialog").locator("img").getAttribute("src"),await image.getAttribute("src"));
    if(shape==="landscape")await auditAccessibility(page,"cover enlargement dialog");
    await page.keyboard.press("Escape"); await expect(page.getByRole("dialog")).toBeHidden(); await expect(enlarge).toBeFocused();
    if(shape==="landscape")await auditAccessibility(page,"event detail desktop");
    await page.setViewportSize({width:390,height:844}); await expect(page.getByRole("button",{name:"Search events"})).toBeVisible();
    await page.getByRole("button",{name:"Search events"}).click(); await expect(page.getByRole("combobox",{name:"Search events"})).toBeVisible(); await page.getByRole("button",{name:"Close search"}).click();
    if(previewDir)await page.screenshot({path:path.join(previewDir,`detail-${shape}-mobile.png`),fullPage:true,style:".mobile-nav { position: static !important; }"});
    assert.equal(await image.evaluate(e=>getComputedStyle(e).objectFit),"contain"); await page.setViewportSize({width:1280,height:900}); await page.unroute(coverPattern);
  }
  passed("landscape, portrait and square covers contain full artwork; authorized native dialog and mobile header search work");
  for (const url of ["/admin", "/admin/events", "/demo"]) {
    await page.goto(base+url); await expect(page.getByRole("heading",{name:"Administrator access required"})).toBeVisible();
  }
  await page.goto(base+"/organizer");await expect(page.getByRole("heading",{name:"Organizer access required"})).toBeVisible();
  passed("anonymous and ordinary-member route gates preserve organizer, administrator and Demo permissions");
  await context.addCookies([{name:"fixture-demo-admin",value:"yes",url:base}]);
  const demoRequests = [];
  const monitorDemo = request => { if (new URL(request.url()).pathname.startsWith("/api/") || new URL(request.url()).pathname.startsWith("/auth/")) demoRequests.push(request.url()); };
  page.on("request", monitorDemo);
  await page.goto(base+"/demo");
  await expect(page.locator(".demo-label")).toBeVisible();
  await expect(page.getByRole("heading",{name:"Upcoming events"})).toBeVisible();
  await expect(page.getByRole("link",{name:"Exit Demo Mode"})).toBeVisible();
  await expect(page.getByRole("button",{name:"Load interactive map"})).toBeVisible();
  await page.locator(".demo-presenter-controls summary").click(); await expect(page.getByLabel("Demo perspective")).toBeVisible();
  await page.locator(".demo-presenter-controls summary").click(); await screenshot("demo-explore-desktop");
  await page.setViewportSize({width:390,height:844}); await auditAccessibility(page,"Demo Explore mobile"); await screenshot("demo-explore-mobile");
  await page.setViewportSize({width:1280,height:900});
  await page.locator(".event-tile").first().click(); await expect(page.locator(".editorial-event-grid")).toBeVisible(); await screenshot("demo-detail-desktop");
  await page.setViewportSize({width:390,height:844});
  if(previewDir)await page.screenshot({path:path.join(previewDir,"demo-detail-mobile.png"),fullPage:true,style:".mobile-nav { position: static !important; }"});
  await expect(page.locator(".custom-cover-detail")).toHaveCount(0);
  assert.deepEqual(demoRequests, [], "Demo must not request production cover or other application endpoints");
  page.off("request", monitorDemo);
  passed("Demo Mode disclosure, controls, exit link, shared layouts and explicit Mapbox opt-in; no production API requests");
  await context.clearCookies(); await page.goto(base+"/login"); await expectGuest(page); await auditAccessibility(page,"guest login mobile");
  await signIn(page);
  await page.setViewportSize({width:320,height:760}); await page.goto(base+"/profile");
  await expect(page.getByRole("heading",{name:"My community impact"})).toBeVisible();
  const settings=page.locator(".tabs").getByRole("button",{name:"Settings"});await settings.focus();await expect(settings).toBeFocused();
  await auditAccessibility(page,"profile 320px");
  await page.goto(base+"/leaderboard"); await expect(page.getByRole("button",{name:"Open account menu"})).toBeVisible(); await auditAccessibility(page,"leaderboard 320px");
  if (accessibilityIssues.length) { console.error(JSON.stringify(accessibilityIssues,null,2)); throw Error("Accessibility violations found"); }
  console.log(`Event access browser fixture: ${checks} checks passed. No remote services used.`);
} finally {
  if(browser)await browser.close();
  if(server){server.kill();await Promise.race([new Promise(resolve=>server.once("close",resolve)),delay(1500)]);}
  await rm(temp,{recursive:true,force:true,maxRetries:3,retryDelay:200});
}
