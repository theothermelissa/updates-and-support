# Implementation plan: several photos at once, and photo carousels

Bridges `spec/updates.md` ("An update", "The feed", "Writing an update", "Public updates", "Photos") and the current code. One PR, sized for one session. Part A (the editor and the limit) and Part B (the carousel) touch disjoint files, so two implementers can build them in parallel, each in its own worktree; each ticks only its own part's steps here. The browser check runs once both parts are in.

Nothing changes in how photos are stored, uploaded, or signed, or in who can see them: no schema change, no new endpoint, nothing new sent to readers, and the server's only change is the limit. No new dependency: swiping is CSS scroll snapping.

## Why a second photo replaces the first

`addPhoto` calls `insertContent`, which runs `insertContentAt` and then `selectionToInsertionEnd(tr, …, -1)`. That calls `Selection.near($end, -1)`, which searches backwards first, and `findSelectionIn` returns a `NodeSelection` on the first selectable atom it meets: the photo just inserted. So the photo is left node-selected whenever the insertion ends between blocks rather than in the text after it: a photo added at the end of a line, at the end of the update, or in an empty paragraph, which `insertContentAt` replaces with the photo. Only a photo added at the start or in the middle of a line escapes, because the cursor lands in that line's text after it. StarterKit's `TrailingNode` then appends an empty paragraph at the end, but the selection stays on the photo. `focus()` leaves a node selection alone, so the next `insertContent` replaces the selected photo. A scratch run with a copy of the photo node confirmed each case; nothing about it depends on the browser.

## Part A: the editor and the limit

Files: `src/lib/doc.ts`, `server/richText.ts`, `server/richText.test.ts`, `tests/integration/photos.test.ts`, `src/editor/photo.tsx`, `src/editor/RichEditor.tsx`, `src/editor/extensions.test.ts`, `src/api.ts` (a comment), `README.md`.

- [x] **A1. Ten photos.** Export `MAX_PHOTOS = 10` from `src/lib/doc.ts`, the document shape the server and the editor share, and use it in `server/richText.ts` (replacing its own constant, so the refusal reads "An update can have at most 10 photos") and in the editor (replacing the constant in `photo.tsx`). Update the tests that count photos (see "Tests").
- [x] **A2. Inserting photos (`src/editor/photo.tsx`).**
  - `insertPhotos(editor, cards)` runs one chain, so one undo removes the whole batch: `focus()`, then `insertContentAt(<the selection's end>, <the cards as photo nodes>)`, then the cursor goes below the last card. Inserting at the selection's end, rather than over the selection, means a selected photo (clicking a card's image selects it) or selected text is kept and the cards go after it. With a plain cursor the placement is exactly the current one, which replaces an empty paragraph, splits a paragraph, and closes a list or quote so photos stay at the top level. To place the cursor: find the last card by its `clientId`; unless the node right after it is an empty paragraph, insert an empty paragraph there; set a `TextSelection` inside it. Every card gets a `clientId`, placeholders included (`cleanDoc` already strips it).
  - `photosToAdd(chosen, inUpdate)` returns `{ count, message }`: `count` is `chosen`, capped at `max(0, MAX_PHOTOS - inUpdate)`. When some don't fit, `message` is "An update can have up to 10 photos, so the last 2 you chose weren't added." or, for one, "An update can have up to 10 photos, so the last one you chose wasn't added."; otherwise null.
  - `setPhotoAttrs` does nothing once the editor is destroyed (Cancel while a photo uploads), and marks its transaction `addToHistory: false`. An upload finishing isn't an edit to undo. While uploads are in the undo history, Ctrl+Z after one finishes puts the card back to "Uploading…" with no photo, and Post stays disabled until the card is removed. Batches make that likelier, since the family member keeps typing while photos finish. Add `removePhoto(editor, clientId)`, built the same way.
  - `PhotoCard` already draws a grey 4:3 box for a photo with no preview yet; label that box "Photo" instead of "Placeholder photo" unless the photo is a placeholder.
- [x] **A3. Choosing several (`src/editor/RichEditor.tsx`).**
  - The button reads "Add photos", or "10 photos is the most" (disabled) at the limit. The hidden input gets `multiple`, and its `onChange` passes `Array.from(files)` to `addPhotos` and clears the input.
  - `addPhotos(files)`: call `photosToAdd(files.length, photoCount(editor))`, where placeholders count, and keep the first `count` files. Replace the messages shown under the toolbar with its message, if any. In placeholder mode, insert that many placeholder cards with `insertPhotos` and stop.
  - In real mode, insert every card at once: `{ caption: "", clientId, uploading: true }`, which draws a grey box with "Uploading…". Then prepare the files one at a time, in order, because shrinking several large photos at once can crash a phone's tab. For each file: skip it if its card has been removed, and stop if the editor has been destroyed. Run `preparePhoto(file)`. If it's refused, `removePhoto` its card and add the message (each distinct message is shown once). Otherwise set the card's `preview` to an object URL of the prepared photo, at most 1600 px wide, so ten previews stay light where ten full-size originals might not. Then `await readPhotoDate(file)` (it reads the whole original, so it stays in the one-at-a-time step), and start the upload without waiting for it before preparing the next file. The upload works as it does now: `uploadPhoto`, then `onPhotoDate(publicId, date)` and `setPhotoAttrs({ publicId, uploading: false, error: null })`, or the error on the card.
  - Preparation runs through one queue (a `useRef` holding the last promise, whose steps never reject), so photos chosen while an earlier batch is still being prepared wait their turn. Their cards still appear at once.
  - `photoError` becomes a list of messages, shown under the toolbar where the single message is now.
- [x] **A4.** "Add photo" becomes "Add photos" in `README.md` (the `CLOUDINARY_URL` paragraph under Deployment) and in the comments of `RichEditor.tsx`, `photo.tsx`, `server/richText.ts`, and `src/api.ts`.
- [x] **A5.** The Part A tests below; `npm run typecheck` and `npm test`.

## Part B: the carousel

Files: `src/components/blurredBackdrop.tsx` (new), `src/components/video.tsx`, `src/components/carousel.tsx` (new), `src/richText.tsx`, `src/richText.test.tsx`.

`carousel.tsx` and `blurredBackdrop.tsx` use relative imports only, never `@/`: `src/richText.test.tsx` loads them through `richText.tsx`, and the unit tests don't resolve the `@` alias, which is why `photo.tsx` imports relatively too.

- [x] **B1. Shared backdrop.** Move `BlurredBackdrop` from `video.tsx` into `blurredBackdrop.tsx`, and import it in `video.tsx`. Its `<img>` gains `loading="lazy"` and `referrerPolicy="no-referrer"`, matching the photo it sits behind; that's harmless for video stills.
- [x] **B2. `PhotoCarousel` in `src/components/carousel.tsx`**, given `photos: { url: string | null; caption: string; alt: string }[]` (two or more).
  - **Root:** `role="group"`, `aria-roledescription="carousel"`, and an `aria-label` such as "5 photos". It sets `whitespace-normal`, since the document is `pre-wrap`.
  - **Scroller:** a flex row with `overflow-x-auto overflow-y-hidden snap-x snap-mandatory overscroll-x-contain motion-safe:scroll-smooth` and a hidden scrollbar (`[scrollbar-width:none] [&::-webkit-scrollbar]:hidden`). Each slide is a `<figure>` with `w-full shrink-0 snap-start snap-always`, holding the frame and then its `<figcaption>`, styled like a single photo's caption. `snap-always` makes a fling stop at the next photo. `overscroll-x-contain` keeps a swipe at either end from dragging the page or triggering the browser's back gesture. A flex row stretches every slide to the tallest one, so the carousel keeps the height of its tallest caption with no measuring.
  - **Frame:** `relative w-full max-h-[70svh] overflow-hidden rounded-lg bg-muted`, with `style={{ aspectRatio: ratio }}`. `ratio` is carousel state: 4/3 until the first slide's photo loads, then its `naturalWidth / naturalHeight` clamped between 3/4 and 16/9. A placeholder or missing first photo leaves it at 4/3. `w-full` must be explicit: with `width: auto`, Chromium narrows an `aspect-ratio` box to keep its ratio when `max-height` applies (checked in headless Chromium), where the frame must stay full width with the extra space filled. The cap exists because on a wide screen the feed's photos are 640 px wide (the 42rem card less its padding; 608 px on the signed-out page). A 3:4 frame there would be 853 px tall, more than a typical laptop window shows (about 650–860 px), so `max-h-[70svh]` keeps the frame, its captions, and the dots on screen. On a phone held upright it rarely applies: at 360 px the frame is 296 px wide, so 3:4 is 395 px tall.
  - **Inside the frame:** with a url, `BlurredBackdrop`, then the photo with its `alt` and `relative size-full object-contain`. Both images get `loading="lazy"` and `referrerPolicy="no-referrer"`, and the photo stays `opacity-0` until it has loaded, as `FeedPhoto` does. Without a url, a `size-full` box with `role="img" aria-label="Placeholder photo"` sits on the frame's grey.
  - **Overlay:** a sibling of the scroller inside a shared `relative` wrapper, `pointer-events-none absolute top-0 left-0 w-full max-h-[70svh]` with the same `aspectRatio`, so it covers exactly the frame. It holds:
    - the counter: `aria-hidden`, at the top right, `{index + 1} / {n}` in small white text on a rounded `bg-black/55`;
    - the arrows: `pointer-events-auto`, vertically centered at `left-2` and `right-2`. Use plain `<button type="button">`s, not the shared `Button`, so class merging can't decide their display. They're `size-11 rounded-full`, `bg-background/90` with a shadow, with lucide chevrons and `aria-label` "Previous photo" and "Next photo". They show only under `[@media(hover:hover)_and_(pointer:fine)]` and are hidden otherwise, never by `:hover`. Previous isn't rendered on the first photo, and Next isn't on the last. A press calls `scrollTo` with `left: (index ± 1) × clientWidth`; the scroller's CSS makes it smooth unless the reader prefers reduced motion. When the pressed arrow had focus and is removed at the first or last photo, focus moves to the other arrow, so a keyboard user isn't dropped.
  - **Index:** the scroller's `onScroll` sets `index` to `round(scrollLeft / clientWidth)`, clamped to the photos.
  - **Dots:** under the scroller, `aria-hidden`, one per photo, with the current one darker (`bg-foreground/60` against `bg-foreground/20`). They aren't buttons.
- [x] **B3. Grouping in `src/richText.tsx`.** At the top level only, walk the blocks into runs. A run starts at a photo and continues through photos and blank paragraphs, meaning paragraphs with no text but spaces and line breaks. A run with two or more photos is one `PhotoCarousel`; a run with one photo is the current `<figure>`, unchanged. Blank paragraphs inside a run aren't drawn. That also removes the blank line that the empty paragraph the editor leaves under photos (the cursor's line, or the one TipTap keeps at the end) would otherwise draw below them. The `httpsUrl` check stays here, and the carousel gets `url: null` for anything else. Numbering stays update-wide: `alt` is "Photo n of total", counting placeholders, across single photos and carousels alike. Nested content and `trailing` are unchanged.
- [x] **B4.** The Part B tests below; `npm run typecheck` and `npm test`.

## Tests

No visibility or permission rule changes, so there are no new integration tests or mutation proofs. One existing integration test changes, because seven photos are now allowed.

Unit, `src/editor/extensions.test.ts` (Part A):
- **"adds each new photo after the photos already there, never replacing one"**: in an empty editor, `insertPhotos` A, then B, gives A, B. With A selected (`setNodeSelection`), adding C puts it right after A, and B stays. With "Hello" selected in "Hello world", a photo goes after it and the text stays.
- **"adds several photos together in order, with the cursor in an empty paragraph below them"**: in `<p>Before</p><p>After</p>` with the cursor after "Before", adding A, B, C gives Before, A, B, C, an empty paragraph holding the cursor, then After. Adding D then puts it right after C, with the cursor below D, and typing "Typed" lands in that paragraph.
- **"adds only the chosen photos that fit under 10, and says how many weren't"**: `photosToAdd(3, 8)` gives 2 and the "last one" message; `photosToAdd(4, 8)` gives 2 and "the last 2"; `photosToAdd(10, 0)` and `photosToAdd(1, 9)` give all of them and no message.
- **"adds photos only at the top level, in a form the server accepts with placeholders on"**: now uses `insertPhotos`; assertions unchanged.

Unit, `src/richText.test.tsx` (Part B):
- **"draws photos in a row as one carousel, skipping blank paragraphs between and after them"**: a photo, an empty paragraph, a second photo, a paragraph holding only a line break, a photo with a `javascript:` url, a photo with no url, a placeholder, and an empty paragraph give exactly one `aria-roledescription="carousel"`. The alts "Photo 1 of 5" and "Photo 2 of 5" appear in that order, both urls are drawn, and there are three "Placeholder photo" boxes, no `javascript:`, and no `<p`.
- **"keeps photos with text between them apart, numbering photos across the update"**: two photos, "Between", one photo, "And", two photos give two carousels and one single `<figure>`, with "Photo 1 of 5" through "Photo 5 of 5" in document order.
- **"draws a lone photo as before, with no blank line for empty paragraphs after it"**: text, a placeholder, and two empty paragraphs give `<p>Text</p>`, then the single-photo `<figure>` exactly as the existing placeholder test expects, and nothing after it.
- The two existing photo tests, **"draws a real photo full width, in a grey box until it loads"** and **"draws a placeholder photo as a grey box, with its caption beneath when it has one"**, keep their photos single by putting text between them or drawing each in its own document. What they expect for each photo doesn't change.

Unit, `server/richText.test.ts` (Part A): **"refuses a seventh photo"** becomes **"refuses an eleventh photo"** (10 accepted, 11 refused). The real-photo refusal test sends 11 photos and expects `/at most 10/`.

Integration, `tests/integration/photos.test.ts` (Part A): **"refuses another family's id, a tampered id, a duplicate, a seventh, and a new id while photos are off"** becomes "…a duplicate, an eleventh, and…", with 11 photos.

## Browser check

A subagent that wrote neither part runs it in its own worktree after both parts are in. It uses the cloud setup in `claude/lessons.md` ("Cloud sessions differ from Melissa's Mac"): the scratchpad server that runs the `api/` handlers behind Vite, Playwright from `/opt/node-tools`, and a session cookie for the family member. Fictional data only (the Rivera family).

- **Setup.** Start the server with a made-up `CLOUDINARY_URL=cloudinary://1234:abcd@demo`, so the feed signs photo links and the editor asks for upload tickets. In Playwright, answer each `https://res.cloudinary.com/**` image with an SVG of a chosen size per public id. Answer `https://api.cloudinary.com/**` uploads with `{"public_id": …}` read from the posted form, plus `Access-Control-Allow-Origin: *`. No real Cloudinary account is needed. Seed with `createUpdate` and fake family ids, as `tests/integration/photos.test.ts` does:
  - a four-photo carousel whose first photo is 3:4, with captions that are missing, short, and 300 characters long;
  - a carousel whose first photo is 21:9;
  - two photos with text between them;
  - ten photos;
  - a carousel whose first photo is a placeholder;
  - a public copy of the first, with public updates turned on.
- **Phone, 360×740 with `hasTouch` and `isMobile`, on the feed and the signed-out page.**
  - `document.documentElement.scrollWidth` equals the window's width.
  - No arrows show.
  - The frames are 3:4, 16:9 (for the 21:9 photo), and 4:3 (placeholder first).
  - The blurred fill shows beside and above mismatched photos (screenshot).
  - A touch swipe of one photo (CDP `Input.synthesizeScrollGesture` with `gestureSourceType: "touch"`) settles on the next photo. The counter then reads "2 / 4" and the second dot is the dark one. The carousel's height, the position of what's below it, and `scrollY` don't change, including when moving onto the 300-character caption.
  - Ten dots fit.
- **Desktop, 1280×800.**
  - The arrows show, except Previous on the first photo and Next on the last.
  - A click, or Enter from the keyboard, moves one photo. Pressing Enter on Next until the last photo leaves focus on Previous.
  - The 3:4 frame is 640 px wide and capped at 560 px tall, not narrowed.
- **Editor, as the family member.** Make files in the page with a canvas and set them on the hidden input with a `DataTransfer`, as `claude/lessons.md` describes for videos.
  - Three files at once give three cards in that order, each grey with "Uploading…" until its photo shows. Two more then go right after the third, and typing then lands below the fifth.
  - With eight photos in the update, choosing four adds two and shows "An update can have up to 10 photos, so the last 2 you chose weren't added." The button then reads "10 photos is the most" and is disabled.
  - Three files with an 11 MB undecodable one in the middle: the other two are added, with the "too large for this browser" message.
  - After posting, the feed shows one carousel with no blank line under it.
- **For Melissa on the preview:** choosing ten large photos at once on her iPhone (no crash, and all of them upload), the feel of swiping there, the arrows on her Mac, and the signed-out page.

## Cut for speed

- Reordering photos: to move one, remove it and add it again.
- A compact thumbnail view of the photos in the editor.
- Dragging photos.
- Zooming, or a full-screen view of a photo.
- Keeping upload progress out of the document entirely. With A2's `addToHistory: false`, Ctrl+Z no longer undoes an upload finishing. Undoing a caption typed while its photo was still uploading can still put that card back to "Uploading…"; removing it and adding it again fixes it.

## Discoveries

- The browser check passed: 74 checks in headless Chromium on a phone (360×740 with touch) and a desktop (1280×800), covering the feed, the signed-out page, the live feed's refresh (switching the tab away and back, and the 30-second check), and the editor as a family member.
- The carousel keeps the height of its tallest caption so nothing below it moves, which leaves a blank gap above the dots on slides with much shorter captions. At 360 px, one 300-character caption leaves about 120 px of blank space between a one-line caption and the dots.
- On desktop, a one-device-pixel sliver of the next slide's caption can show at the carousel's right edge when the frame sits at a fractional x (728.5 px in the feed). It disappears with the captions hidden. Cosmetic.
- In Chromium the scroll area is itself a Tab stop, with no label, between the text above and the Next arrow: Chromium makes a scroller keyboard-focusable when nothing inside it is. With it focused, ← and → move one photo and the counter follows.
- `Input.synthesizeScrollGesture` with `gestureSourceType: "touch"` scrolls nothing in this headless Chromium. Raw CDP `Input.dispatchTouchEvent` works: touchStart, about 12 touchMoves 16 ms apart, then touchEnd, in a context with `hasTouch` and `isMobile`.
- A Playwright `fullPage: true` screenshot switches the page to desktop pointer media (`hover: hover`, `pointer: fine`) for good, so the arrows then appear on the "phone". On a phone, take viewport screenshots only, or measure before any full-page one.
