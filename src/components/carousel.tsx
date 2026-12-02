import { useEffect, useRef, useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { BlurredBackdrop } from "./blurredBackdrop.js";

// Imports here stay relative: the unit tests load this through richText.tsx and don't resolve "@/".

export type CarouselPhoto = { url: string | null; caption: string; alt: string };

// The frame takes the first photo's shape, but no taller than 3:4 and no wider than 16:9.
const TALLEST = 3 / 4;
const WIDEST = 16 / 9;

// Arrows show only on a device with a fine pointer that can hover; a touch screen swipes instead.
const ARROW =
  "pointer-events-auto absolute top-1/2 hidden size-11 -translate-y-1/2 items-center justify-center rounded-full bg-background/90 text-foreground shadow-md outline-none hover:bg-background focus-visible:ring-3 focus-visible:ring-ring/50 [@media(hover:hover)_and_(pointer:fine)]:flex";

// Two or more photos in one frame, one at a time. Each swipe snaps to the next photo; the
// arrows scroll by one. Each photo shows whole over a blurred copy of itself, in a frame
// that keeps one shape: grey 4:3 until the first photo loads, then that photo's, clamped.
// The flex row stretches every slide to the tallest, so the carousel keeps the height of its
// longest caption and nothing below it moves.
export function PhotoCarousel({ photos }: { photos: CarouselPhoto[] }) {
  const scroller = useRef<HTMLDivElement>(null);
  const prev = useRef<HTMLButtonElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const refocus = useRef<"prev" | "next" | null>(null);
  const [index, setIndex] = useState(0);
  // Tied to the photo it was measured from, so an edit that changes the first photo resets it.
  const [first, setFirst] = useState<{ url: string; ratio: number } | null>(null);
  const n = photos.length;
  const current = Math.min(index, n - 1);
  const frame = { aspectRatio: first && first.url === photos[0].url ? first.ratio : 4 / 3 };

  // Focuses the arrow that scrolled noted, once it's drawn.
  useEffect(() => {
    const to = refocus.current === "prev" ? prev.current : refocus.current === "next" ? next.current : null;
    refocus.current = null;
    to?.focus();
  }, [current]);

  // Follows the photo in view. Reaching either end removes that end's arrow, so if it has focus,
  // focus moves to the other arrow and a keyboard user isn't dropped.
  function scrolled() {
    const el = scroller.current;
    if (!el || !el.clientWidth) return;
    const i = Math.min(n - 1, Math.max(0, Math.round(el.scrollLeft / el.clientWidth)));
    if (i === current) return;
    const focused = document.activeElement;
    if (i === n - 1 && focused && focused === next.current) refocus.current = "prev";
    if (i === 0 && focused && focused === prev.current) refocus.current = "next";
    setIndex(i);
  }

  // Smooth unless the reader prefers reduced motion, from the scroller's CSS.
  function go(step: number) {
    const el = scroller.current;
    el?.scrollTo({ left: (current + step) * el.clientWidth });
  }

  return (
    <div role="group" aria-roledescription="carousel" aria-label={`${n} photos`} className="space-y-2 whitespace-normal">
      <div className="relative">
        <div
          ref={scroller}
          onScroll={scrolled}
          className="flex snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain motion-safe:scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {photos.map((photo, i) => {
            const url = photo.url;
            return (
              <figure key={i} className="w-full shrink-0 snap-start snap-always space-y-2">
                {/* w-full is explicit: with width auto, Chromium narrows an aspect-ratio box when max-height applies. */}
                <div className="relative max-h-[70svh] w-full overflow-hidden rounded-lg bg-muted" style={frame}>
                  {url ? (
                    <SlidePhoto
                      url={url}
                      alt={photo.alt}
                      onRatio={i === 0 ? (ratio) => setFirst({ url, ratio: Math.min(WIDEST, Math.max(TALLEST, ratio)) }) : undefined}
                    />
                  ) : (
                    <div className="size-full" role="img" aria-label="Placeholder photo" />
                  )}
                </div>
                {photo.caption && <figcaption className="text-sm text-muted-foreground">{photo.caption}</figcaption>}
              </figure>
            );
          })}
        </div>
        {/* Sized like the frame, so it covers exactly the photo showing. */}
        <div className="pointer-events-none absolute top-0 left-0 max-h-[70svh] w-full" style={frame}>
          <span aria-hidden className="absolute top-2 right-2 rounded-full bg-black/55 px-2 py-0.5 text-xs text-white tabular-nums">
            {current + 1} / {n}
          </span>
          {current > 0 && (
            <button ref={prev} type="button" className={`${ARROW} left-2`} onClick={() => go(-1)} aria-label="Previous photo">
              <ChevronLeftIcon className="size-6" />
            </button>
          )}
          {current < n - 1 && (
            <button ref={next} type="button" className={`${ARROW} right-2`} onClick={() => go(1)} aria-label="Next photo">
              <ChevronRightIcon className="size-6" />
            </button>
          )}
        </div>
      </div>
      <div aria-hidden className="flex justify-center gap-1.5">
        {photos.map((_, i) => (
          <span key={i} className={`size-1.5 rounded-full ${i === current ? "bg-foreground/60" : "bg-foreground/20"}`} />
        ))}
      </div>
    </div>
  );
}

// Hidden until it has loaded, as in the feed, then whole over its blurred copy. onRatio gets
// its shape once it loads.
function SlidePhoto({ url, alt, onRatio }: { url: string; alt: string; onRatio?: (ratio: number) => void }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <>
      <BlurredBackdrop src={url} />
      <img
        src={url}
        alt={alt}
        loading="lazy"
        referrerPolicy="no-referrer"
        onLoad={(e) => {
          setLoaded(true);
          const { naturalWidth, naturalHeight } = e.currentTarget;
          if (naturalWidth && naturalHeight) onRatio?.(naturalWidth / naturalHeight);
        }}
        className={loaded ? "relative size-full object-contain" : "relative size-full object-contain opacity-0"}
      />
    </>
  );
}
