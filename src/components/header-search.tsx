"use client";
import { useEffect, useId, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "./session-provider";
import { Icon } from "./ui";
type Result = { id: string; title: string; place: string; date: string };
export function HeaderSearch() {
  const { access, isCurrentAccess } = useSession();
  const router = useRouter();
  const path = usePathname();
  const id = useId();
  const root = useRef<HTMLFormElement>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [results, setResults] = useState<Result[]>([]);
  const [resultRevision, setResultRevision] = useState<number | null>(null);
  const visibleResults = access.verified && resultRevision === access.revision && isCurrentAccess(access) ? results : [];
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    setOpen(false);
    setMobileOpen(false);
  }, [path]);
  useEffect(() => {
    setQuery("");
    setOpen(false);
    setActive(-1);
  }, [access.viewerId]);
  useEffect(() => {
    setResultRevision(null);
    if (!access.verified || !query.trim()) {
      setResults([]);
      setStatus("");
      setError("");
      return;
    }
    const controller = new AbortController();
    setResults([]);
    setActive(-1);
    setStatus("Searching events…");
    setError("");
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/events/search?q=${encodeURIComponent(query.trim())}`,
          {
            signal: AbortSignal.any([
              controller.signal,
              AbortSignal.timeout(10000),
            ]),
            cache: "no-store",
          },
        );
        const data = await response.json();
        if (controller.signal.aborted || !isCurrentAccess(access)) return;
        if (!response.ok || data.viewerId !== access.viewerId)
          throw new Error("Unable to search right now. Please try again.");
        setResults(data.events);
        setResultRevision(access.revision);
        setStatus(
          data.total
            ? `${data.total} matching ${data.total === 1 ? "event" : "events"}.`
            : "No matching events. Try a title, category, organizer, or location.",
        );
      } catch {
        if (!controller.signal.aborted && isCurrentAccess(access)) {
          setError("Unable to search right now. Please try again.");
          setStatus("");
        }
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, access, isCurrentAccess]);
  useEffect(() => {
    if (open && active >= 0 && visibleResults.length)
      root.current
        ?.querySelectorAll("[role=option]")
        [active]?.scrollIntoView({ block: "nearest" });
  }, [active, open, visibleResults.length]);
  const choose = (result: Result) => {
    if (!isCurrentAccess(access)) return;
    setOpen(false);
    router.push(`/events/${result.id}`);
  };
  return (
    <form
      ref={root}
      role="search"
      aria-label="Site-wide event search"
      className={`header-search${mobileOpen ? " mobile-search-open" : ""}`}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false);
      }}
      onSubmit={(e) => {
        e.preventDefault();
        setOpen(false);
        router.push(
          query.trim() ? `/?q=${encodeURIComponent(query.trim())}` : "/",
        );
      }}
    >
      <button type="button" className="btn outline mobile-search-trigger" aria-label={mobileOpen ? "Close search" : "Search events"} aria-expanded={mobileOpen} aria-controls={`${id}-field`} onClick={() => { setMobileOpen(!mobileOpen); if (!mobileOpen) requestAnimationFrame(() => inputRef.current?.focus()); else setOpen(false); }}><Icon name={mobileOpen ? "close" : "search"} /></button>
      <div className="topsearch" id={`${id}-field`}>
        <Icon name="search" />
        <input
          ref={inputRef}
          aria-label="Search events"
          placeholder="Search events"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={access.verified && open && Boolean(query.trim())}
          aria-controls={`${id}-results`}
          aria-activedescendant={
            open && active >= 0 && visibleResults[active] ? `${id}-${active}` : undefined
          }
          aria-describedby={`${id}-status`}
          value={query}
          maxLength={200}
          autoComplete="off"
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              setOpen(false);
              setActive(-1);
            } else if (
              (e.key === "ArrowDown" || e.key === "ArrowUp") &&
              visibleResults.length
            ) {
              e.preventDefault();
              setOpen(true);
              setActive((i) =>
                e.key === "ArrowDown"
                  ? (i + 1) % visibleResults.length
                  : i <= 0
                    ? visibleResults.length - 1
                    : i - 1,
              );
            } else if (
              e.key === "Enter" &&
              open &&
              active >= 0 &&
              visibleResults[active]
            ) {
              e.preventDefault();
              choose(visibleResults[active]);
            }
          }}
        />
      </div>
      {access.verified && open && query.trim() && (
        <div className="header-search-panel">
          <ul
            className="event-search-results"
            role="listbox"
            id={`${id}-results`}
            aria-label="Matching events"
          >
            {visibleResults.map((result, i) => (
              <li
                role="option"
                aria-selected={i === active}
                id={`${id}-${i}`}
                key={result.id}
                className={active === i ? "active" : ""}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => choose(result)}
              >
                <strong>{result.title}</strong>
                <span>
                  {result.date} · {result.place}
                </span>
              </li>
            ))}
          </ul>
          <p id={`${id}-status`} className="small muted" role="status">
            {resultRevision === access.revision && isCurrentAccess(access) ? status : error ? "" : "Searching events…"}
          </p>
          {error && (
            <p role="alert" className="error-note">
              {error}
            </p>
          )}
          <button type="submit" className="linkbutton">
            View all search results
          </button>
        </div>
      )}
    </form>
  );
}
