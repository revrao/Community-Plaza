"use client";
import { useLayoutEffect, useRef, useState } from "react";
import type { Event } from "@/lib/data";
import { coverThumbnailSizes, isCoverBase } from "@/lib/event-covers";
import { EventPhoto } from "./event-photo";

// Only production surfaces opt into delivery of approved event covers.
// The shared presentation and Demo Mode use the approved local registry instead.
export function EventCoverPhoto({ event, decorative = false, thumbnail = false, enlarge = false }: {
  event: Pick<Event, "image" | "type" | "title" | "cover">;
  decorative?: boolean;
  thumbnail?: boolean;
  enlarge?: boolean;
}) {
  const [failedCovers, setFailedCovers] = useState<string[]>([]);
  const cover = event.cover && isCoverBase(event.cover) && !failedCovers.includes(event.cover) ? event.cover : null;
  const dialog = useRef<HTMLDialogElement>(null);
  const [opened, setOpened] = useState(false);
  useLayoutEffect(() => {
    if (!enlarge || !cover) {
      if (dialog.current?.open) dialog.current.close();
      setOpened(false);
    }
  }, [enlarge, cover]);
  if (cover) return <><img
    className={thumbnail ? "custom-cover-thumb" : "custom-cover-detail"}
    src={cover + (thumbnail ? "/thumb-fit-1" : "/detail")}
    srcSet={thumbnail ? Object.keys(coverThumbnailSizes).map((variant, index) => `${cover}/${variant} ${index + 1}x`).join(", ") : undefined}
    width={thumbnail ? 88 : 1440} height={thumbnail ? 88 : 960}
    loading="lazy" decoding="async" alt={decorative ? "" : event.title}
    onError={() => setFailedCovers(previous => [...previous, cover])}
  />{!thumbnail && enlarge && <>
    <button type="button" className="btn outline enlarge-cover" aria-haspopup="dialog" onClick={() => { setOpened(true); dialog.current?.showModal(); }}>Enlarge cover</button>
    <dialog ref={dialog} className="cover-dialog" aria-label={`Event cover for ${event.title}`} onClose={() => setOpened(false)}>
      <button type="button" className="btn outline" autoFocus onClick={() => dialog.current?.close()}>Close image</button>
      {opened && <img src={cover + "/detail"} alt={event.title} onError={() => setFailedCovers(previous => [...previous, cover])} />}
    </dialog>
  </>}</>;
  return <EventPhoto event={event} decorative={decorative} thumbnail={thumbnail} />;
}
