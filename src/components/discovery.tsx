"use client";
import { useEffect, useRef, useState, type ComponentProps } from "react";
import { Explore } from "./explore";
import { EventCoverPhoto } from "./event-cover-photo";
import { useSession } from "./session-provider";
import { isPublicEvent, type Event } from "@/lib/data";

type DiscoveryData = { events: Event[]; error: string; viewerId: string | null };
type Results = DiscoveryData & { revision: number; date: string };

export function Discovery(props: ComponentProps<typeof Explore> & { viewerId: string | null }) {
  const { access, isCurrentAccess } = useSession();
  const [date, setDate] = useState("any");
  const [results, setResults] = useState<Results | null>(null);
  const seed = useRef({ events: props.events, error: props.error, viewerId: props.viewerId, used: false });
  useEffect(() => {
    if (seed.current.events !== props.events || seed.current.error !== props.error || seed.current.viewerId !== props.viewerId) {
      seed.current = { events: props.events, error: props.error, viewerId: props.viewerId, used: false };
    }
    if (!access.verified) {
      setResults(null);
      return;
    }
    if (!seed.current.used && date === "any" && seed.current.viewerId === access.viewerId) {
      const safe = access.viewerId !== null || seed.current.events.every(isPublicEvent);
      setResults({ events: safe ? seed.current.events : [], error: safe ? seed.current.error : "Unable to verify this event list. Please try again.", viewerId: access.viewerId, revision: access.revision, date });
      seed.current.used = true;
      return;
    }
    seed.current.used = true;
    const request = new AbortController();
    setResults(previous => previous?.viewerId === access.viewerId && previous.revision === access.revision ? previous : null);
    const current = () => !request.signal.aborted && isCurrentAccess(access);
    const load = async () => {
      try {
        const response = await fetch("/api/events/discover?date=" + encodeURIComponent(date), { signal: request.signal, cache: "no-store" });
        const data: DiscoveryData = await response.json();
        if (!current()) return;
        if (!response.ok || data.viewerId !== access.viewerId) throw Error(data.viewerId === access.viewerId && data.error || "Unable to verify this event list. Please try again.");
        if (data.viewerId === null && (!Array.isArray(data.events) || !data.events.every(isPublicEvent))) throw Error("Unable to verify this event list. Please try again.");
        setResults({ ...data, revision: access.revision, date });
      } catch (error) {
        if (current()) setResults({ events: [], error: error instanceof Error ? error.message : "Unable to load events.", viewerId: access.viewerId, revision: access.revision, date });
      }
    };
    void load();
    return () => request.abort();
  }, [access, date, isCurrentAccess, props.events, props.error, props.viewerId]);
  const currentAudience = access.verified && isCurrentAccess(access) && results?.viewerId === access.viewerId && results.revision === access.revision;
  const matches = currentAudience && results.date === date;
  // The original anonymous payload is safe for initial rendering even before browser auth resolves.
  const initialPublic = !seed.current.used && props.viewerId === null && date === "any" && props.events.every(isPublicEvent);
  const data = matches ? results : initialPublic ? props : { events: [], error: "" };
  return <Explore {...props} events={data.events} error={data.error} loadingEvents={!matches && !initialPublic} hideMap={!currentAudience && !initialPublic} onDateChange={setDate} renderEventPhoto={event => <EventCoverPhoto event={event} decorative thumbnail />}/>;
}
