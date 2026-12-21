import { NextResponse, type NextRequest } from "next/server";
import { getEvents } from "@/lib/events";
import { eventLocationDisplay } from "@/lib/event-location";
import { filterEvents } from "@/lib/data";
export async function GET(request: NextRequest) {
  const query = (request.nextUrl.searchParams.get("q") ?? "")
    .trim()
    .slice(0, 200);
  if (!query) return NextResponse.json({ viewerId: null, events: [], total: 0 }, { headers: { "Cache-Control": "private, no-store" } });
  const data = await getEvents("any", { includeCovers: false });
  if (data.error)
    return NextResponse.json(
      { error: data.error },
      { status: 503, headers: { "Cache-Control": "private, no-store" } },
    );
  const events = filterEvents(data.events, query, [], "any", "any", null);
  return NextResponse.json(
    {
      viewerId: data.viewerId,
      events: events.slice(0, 6).map((e) => ({
        id: e.id,
        title: e.title,
        place: eventLocationDisplay(e).place,
        date: e.date,
      })),
      total: events.length,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
